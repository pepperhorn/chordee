import { useLayoutEffect, useRef, useState, type SubmitEvent } from "react"
import { ChevronLeft, ChevronRight, Volume2 } from "lucide-react"
import { resolveChordEntry } from "@/lib/chordParser"
import { mobilePartialError } from "@/lib/mobileChordPartials"
import { chordToNashville, formatNashville } from "@/lib/nashville"
import { replaySelectedChord } from "@/lib/plugins/playback/useListenMode"
import type { Chord } from "@/lib/schema"
import { useChartStore, type ChartState } from "@/lib/store"
import { formatChord, getInheritedChord } from "@/lib/utils"

type EntryDraft = {
  selection: ChartState["ui"]["selection"]
  chart: ChartState["chart"]
  value: string
  error?: string
}

const normalize = (value: string) => value.trim().replaceAll("♭", "b").replaceAll("♯", "#")

export function MobileChordEntry({ previous, next }: {
  previous?: () => void
  next?: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<EntryDraft>()
  const chart = useChartStore((s) => s.chart)
  const selection = useChartStore((s) => s.ui.selection)
  const readOnly = useChartStore((s) => s.ui.readOnly)
  const edited = draft?.selection === selection && draft?.chart === chart ? draft : undefined
  const isNashville = chart.meta.notationDisplay === "nashville"
  const { sectionId, measureId, beatId, slotId } = selection ?? {}
  const section = chart.sections.find((s) => s.id === sectionId)
  const measure = section?.measures.find((m) => m.id === measureId)
  const beat = measure?.beats.find((b) => b.id === beatId)
  const slot = beat?.slots.find((s) => s.id === slotId)

  const displayChord = (chord: Chord | null) => {
    if (!chord) return ""
    return isNashville ? formatNashville(chordToNashville(chord, chart.meta.key)) : formatChord(chord)
  }
  const nashville = slot?.nashvilleChord ? formatNashville(slot.nashvilleChord) : ""
  const written = slot?.noChord ? "" : isNashville
    ? nashville || displayChord(slot?.chord ?? null)
    : displayChord(slot?.chord ?? null) || nashville
  const inherited = !written && !slot?.noChord && sectionId && measureId && beatId && slotId
    ? getInheritedChord(chart, sectionId, measureId, beatId, slotId)
    : null
  const placeholder = !slot ? "Tap a beat" : slot.noChord ? "N.C." : inherited
    ? `Inherited: ${displayChord(inherited.chord)}`
    : isNashville ? "Blank · e.g. 4m7" : "Blank · e.g. C/E"

  useLayoutEffect(() => {
    if (input.current === document.activeElement) input.current?.select()
  }, [selection])

  const text = normalize(edited?.value ?? written)
  const hasEdit = text !== normalize(written)
  const canApply = !readOnly && hasEdit
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault()
    const live = useChartStore.getState()
    if (live.ui.selection !== selection || live.chart !== chart || live.ui.editMode !== "chord") return
    if (!live.ui.readOnly && edited && hasEdit && sectionId && measureId && beatId && slotId) {
      if (isNashville || !text.startsWith("/")) {
        const resolved = resolveChordEntry(text, null, isNashville)
        const error = resolved.kind === "chord" ? mobilePartialError(resolved.chord)
          : resolved.kind === "nashville" ? mobilePartialError(resolved.nashvilleChord)
          : resolved.kind === "invalid" ? resolved.error : undefined
        if (error) {
          setDraft({ ...edited, error })
          return
        }
      }
      const result = live.applyRawChordEntry(sectionId, measureId, beatId, slotId, text, isNashville)
      if (result.kind === "invalid") {
        setDraft({ ...edited, error: result.error })
        return
      }
    }
    setDraft(undefined)
    next?.()
  }

  return (
    <form className="mobile-kb-nav mobile-kb-nav--chord" onSubmit={submit}>
      <button type="button" className="mobile-kb-nav-btn" onClick={previous} disabled={!previous} aria-label="Previous beat">
        <ChevronLeft size={22} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="mobile-kb-nav-btn disabled:opacity-40"
        onClick={replaySelectedChord}
        disabled={!written}
        aria-label="Replay chord"
      >
        <Volume2 size={22} aria-hidden="true" />
      </button>
      <label className="mobile-kb-entry">
        <span>Type chord</span>
        <input
          ref={input}
          value={edited?.value ?? written}
          placeholder={placeholder}
          disabled={readOnly || !slot}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint={next ? "next" : "done"}
          aria-invalid={!!edited?.error}
          aria-describedby={edited?.error ? "mobile-chord-error" : written ? undefined : "mobile-chord-status"}
          onChange={(event) => setDraft({ selection, chart, value: event.target.value })}
        />
      </label>
      <button
        type="submit"
        className="mobile-kb-nav-btn"
        disabled={!next && !canApply}
        aria-label={!next && canApply ? "Apply chord" : "Next beat"}
      >
        <ChevronRight size={22} aria-hidden="true" />
      </button>
      {!written && <span id="mobile-chord-status" className="sr-only">{placeholder}</span>}
      {edited?.error && <p id="mobile-chord-error" role="alert">{edited.error}</p>}
    </form>
  )
}
