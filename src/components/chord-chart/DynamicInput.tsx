import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react"
import { useChartStore } from "@/lib/store"
import { useEffectiveScale, useFontConfigField } from "@/lib/fontConfigContext"
import type { LayoutResult } from "@/lib/layout/types"

interface DynamicInputProps {
  layout: LayoutResult
}

export function DynamicInput({ layout }: DynamicInputProps) {
  const selection = useChartStore((s) => s.ui.selection)
  const activeInput = useChartStore((s) => s.ui.activeInput)
  const updateBeat = useChartStore((s) => s.updateBeat)
  const setActiveInput = useChartStore((s) => s.setActiveInput)
  const zoom = useChartStore((s) => s.ui.zoom) / 100
  const dynamicFont = useFontConfigField("dynamic")
  const dynamicScale = useEffectiveScale("dynamicSize")

  const [value, setValue] = useState("")
  const [markPosition, setMarkPosition] = useState<{ left: number; top: number } | null>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedEntry = selection?.slotId
    ? layout.positionMap.entries.find((e) => e.target.slotId === selection.slotId)
    : null
  const beatId = activeInput === "dynamic" && selectedEntry ? selection?.beatId : undefined

  useLayoutEffect(() => {
    const wrapper = popoverRef.current?.closest(".chart-zoom-wrapper")
    const mark = wrapper && beatId && wrapper.querySelector(
      `.beat-group[data-beat-id="${CSS.escape(beatId)}"] .beat-dynamic-mark`,
    )
    if (!wrapper || !mark) {
      setMarkPosition(null)
      return
    }
    const { left, top } = mark.getBoundingClientRect()
    const frame = wrapper.getBoundingClientRect()
    setMarkPosition({ left: (left - frame.left) / zoom, top: (top - frame.top) / zoom })
  }, [beatId, layout, zoom])

  // Load current dynamic value and focus
  useEffect(() => {
    if (activeInput === "dynamic" && selectedEntry && inputRef.current) {
      const chart = useChartStore.getState().chart
      const section = chart.sections.find((s) => s.id === selection!.sectionId)
      const measure = section?.measures.find((m) => m.id === selection!.measureId)
      const beat = measure?.beats.find((b) => b.id === selection!.beatId)

      setValue(beat?.dynamics || "")

      requestAnimationFrame(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      })
    }
  }, [activeInput, selectedEntry?.target.slotId])

  const handleSubmit = useCallback(() => {
    if (!selection?.beatId || !selection.sectionId || !selection.measureId) return

    updateBeat(selection.sectionId, selection.measureId, selection.beatId, {
      dynamics: value.trim() || undefined,
    })

    setActiveInput("none")
  }, [selection, value, updateBeat, setActiveInput])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault()
        handleSubmit()
      }
      if (e.key === "Escape") {
        e.preventDefault()
        setActiveInput("none")
      }
      e.stopPropagation()
    },
    [handleSubmit, setActiveInput]
  )

  if (!beatId || !selectedEntry) return null

  const { rect } = selectedEntry
  const scale = layout.scale ?? 1
  const visualFontSize = Math.round(12 * dynamicScale) * scale
  const fontSize = Math.max(16, visualFontSize)

  return (
    <div
      ref={popoverRef}
      className="dynamic-input-popover absolute z-50"
      data-beat-id={beatId}
      style={markPosition ?? {
        left: rect.x * scale - 5,
        top: (rect.y + rect.height) * scale - 4,
      }}
    >
      <div className="dynamic-input-wrapper flex flex-col">
        <input
          ref={inputRef}
          className="dynamic-input-field h-6 w-20 rounded border border-input bg-background italic shadow-md focus:outline-none focus:ring-2 focus:ring-ring"
          style={{
            fontFamily: `${dynamicFont}, serif`,
            fontSize,
            // iOS uses the computed font size before transforms.
            transform: visualFontSize < fontSize ? `scale(${visualFontSize / fontSize})` : undefined,
            transformOrigin: "top left",
            lineHeight: 1,
          }}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleSubmit}
          placeholder="e.g. mf"
          spellCheck={false}
          autoComplete="off"
          aria-label="Dynamic marking"
        />
      </div>
    </div>
  )
}
