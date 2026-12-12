import { useState, useEffect, useRef, useCallback } from "react"
import { useChartStore } from "@/lib/store"
import { formatNashville } from "@/lib/nashville"
import { formatChord } from "@/lib/utils"
import { useEffectiveScale } from "@/lib/fontConfigContext"
import { useGlyphMetrics } from "@/lib/glyphs/useGlyphMetrics"
import type { LayoutResult } from "@/lib/layout/types"


interface ChordInputProps {
  layout: LayoutResult
}

export function ChordInput({ layout }: ChordInputProps) {
  const selection = useChartStore((s) => s.ui.selection)
  const applyRawChordEntry = useChartStore((s) => s.applyRawChordEntry)
  const notationDisplay = useChartStore((s) => s.chart.meta.notationDisplay)
  const editMode = useChartStore((s) => s.ui.editMode)
  const setSelection = useChartStore((s) => s.setSelection)
  const chordFont = useChartStore((s) => s.ui.fontConfig.chord)
  const chordScale = useEffectiveScale("chordSize")
  const metrics = useGlyphMetrics()
  const zoom = useChartStore((s) => s.ui.zoom)
  const readOnly = useChartStore((s) => s.ui.readOnly)

  const [value, setValue] = useState("")
  const [error, setError] = useState("")
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const isNashville = notationDisplay === "nashville"
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768
  const committedValue = useChartStore((s) => {
    const target = s.ui.selection
    if (!target?.slotId) return ""
    const section = s.chart.sections.find((sec) => sec.id === target.sectionId)
    const measure = section?.measures.find((m) => m.id === target.measureId)
    const beat = measure?.beats.find((b) => b.id === target.beatId)
    const slot = beat?.slots.find((candidate) => candidate.id === target.slotId)
    if (slot?.chord) return formatChord(slot.chord)
    if (slot?.nashvilleChord) return formatNashville(slot.nashvilleChord)
    return ""
  })

  // Find the selected slot's position entry
  const selectedEntry = selection?.slotId
    ? layout.positionMap.entries.find((e) => e.target.slotId === selection.slotId)
    : null
  const systemScale = selectedEntry?.systemScale
  const scale = (layout.scale ?? 1) * (systemScale ?? 1)

  // Position the input by finding the actual SVG slot group in the DOM
  useEffect(() => {
    if (!selectedEntry || !selection?.slotId || editMode !== "chord") {
      setPos(null)
      return
    }

    // Find the slot's SVG group element
    const slotEl = document.querySelector(`.slot-group[data-slot-id="${selection.slotId}"]`)
    if (!slotEl) {
      setPos(null)
      return
    }

    // Find the chart-zoom-wrapper (positioned parent for the input overlay)
    const zoomWrapper = slotEl.closest(".chart-zoom-wrapper")
    const container = slotEl.closest(".chart-container")
    if (!container || !zoomWrapper) {
      setPos(null)
      return
    }

    const slotRect = (slotEl.querySelector(".slot-hit-area") ?? slotEl).getBoundingClientRect()
    const wrapperRect = zoomWrapper.getBoundingClientRect()
    const zoomScale = zoom / 100

    // Find a visible chord-symbol on the same line to get the correct chord text Y
    const lineGroup = slotEl.closest(".chart-line")
    const refChord = slotEl.querySelector(".chord-symbol, .nashville-number--primary")
      ?? lineGroup?.querySelector(".chord-symbol, .nashville-number--primary")
    const refRect = refChord?.getBoundingClientRect()

    // Position relative to the zoom wrapper, undoing the zoom transform
    // Use the reference chord's top for vertical alignment (matches rendered chord baseline)
    setPos({
      left: (slotRect.left - wrapperRect.left) / zoomScale + (slotRect.width / zoomScale) / 2,
      top: refRect
        ? (refRect.top - wrapperRect.top) / zoomScale - 2
        : (slotRect.top - wrapperRect.top) / zoomScale - 2,
    })
  }, [selectedEntry?.target.slotId, editMode, zoom, layout])

  useEffect(() => {
    setValue(committedValue)
    setError("")
  }, [committedValue, selection?.slotId, editMode])

  const inputVisible = !!selectedEntry && editMode === "chord" && !readOnly && (!isMobile || scale < 1) && !!pos
  useEffect(() => {
    if (!inputVisible || isMobile) return
    // Moving the overlay must not pull focus back from a toolbar control.
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus()
      inputRef.current?.select()
    })
    return () => cancelAnimationFrame(frame)
  }, [inputVisible, isMobile, selection])

  const handleSubmit = useCallback(() => {
    if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return

    const { sectionId, measureId, beatId, slotId } = selection

    const result = applyRawChordEntry(
      sectionId,
      measureId,
      beatId,
      slotId,
      value,
      isNashville
    )
    if (result.kind === "invalid") {
      setError(result.error)
      return
    }
    setError("")
  }, [selection, value, isNashville, applyRawChordEntry])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault()
        handleSubmit()
        // Move to next slot
        const entries = layout.positionMap.entries
        const idx = entries.findIndex((en) => en.target.slotId === selection?.slotId)
        if (idx >= 0 && idx < entries.length - 1) {
          const next = entries[idx + 1].target
          setSelection({
            type: "slot",
            sectionId: next.sectionId,
            measureId: next.measureId,
            beatId: next.beatId,
            slotId: next.slotId,
          })
        }
      }
      if (e.key === "Escape") {
        e.preventDefault()
        inputRef.current?.blur()
        setSelection(null)
      }
      // Let Ctrl+Shift+Arrow pass through for subdivision cycling
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        return
      }
      // Let k pass through for key signature picker
      if (e.key === "k") {
        return
      }
      // Let l pass through for listen mode toggle
      if (e.key === "l") {
        return
      }
      e.stopPropagation()
    },
    [handleSubmit, layout, selection, setSelection]
  )

  if (!inputVisible || !pos || !selection?.slotId) return null

  const visualFontSize = Math.round(metrics.chordFontSize * chordScale) * scale
  const fontSize = Math.max(16, visualFontSize)

  return (
    <div
      className="chord-input-inline absolute z-50"
      data-slot-id={selection.slotId}
      style={{
        left: pos.left,
        top: pos.top,
        transform: "translateX(-50%)",
      }}
    >
      <input
        ref={inputRef}
        data-chord-entry=""
        className={`chord-input-field rounded border border-brand px-1 outline-none caret-brand ${isMobile ? "bg-white" : "bg-white/80"} ${
          error ? "chord-input-field--error border-destructive text-destructive" : ""
        }`}
        style={{
          fontFamily: `${chordFont}, serif`,
          fontSize,
          // iOS uses the computed font size on focus, not the transformed size.
          transform: visualFontSize < fontSize ? `scale(${visualFontSize / fontSize})` : undefined,
          transformOrigin: "center top",
          lineHeight: 1,
          textAlign: "center",
          width: `${Math.max(value.length + 1, 3)}ch`,
          minWidth: systemScale ? 0 : "3ch",
          maxWidth: systemScale ? selectedEntry.rect.width : undefined,
          color: error ? undefined : "currentColor",
        }}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setError("")
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (value !== committedValue) handleSubmit()
        }}
        placeholder={isNashville ? "4m7" : "Am7"}
        spellCheck={false}
        autoComplete="off"
        aria-label="Chord input"
        aria-invalid={!!error}
      />
      {error && (
        <span className="chord-input-error absolute left-0 top-full mt-0.5 whitespace-nowrap text-[10px] text-destructive" role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
