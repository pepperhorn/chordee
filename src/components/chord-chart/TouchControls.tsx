import { useState } from "react"
import { ACCIDENTAL_GLYPHS } from "@/lib/keySignature"
import { CHORD_QUALITIES, CHORD_ROOTS as CHORD_SPELLINGS } from "@/lib/constants"
import { useChartStore, type ChartState } from "@/lib/store"
import { chordToNashville, nashvilleToChord } from "@/lib/nashville"
import { isBuilderQuality, mobileChordBuilder } from "@/lib/mobileChordBuilder"
import {
  changeMobileExtension, changeMobileQuality, isAddQuality, mobileExtensionPressed, mobileNinthToRestore, mobileUpperDegree,
} from "@/lib/mobileChordPartials"
import { formatChord, getInheritedChord, getQualitySymbol, isLegacyAugmentedTriad } from "@/lib/utils"
import type { Chord, Division, SlashDuration } from "@/lib/schema"
import { measureMeter, measureRhythm } from "@/lib/slashRhythm"
import { OptionalChordActions } from "./OptionalChordActions"

const DIVISIONS: { div: Division; label: string; symbol: string }[] = [
  { div: "whole", label: "Whole", symbol: "𝅝" },
  { div: "half", label: "Half", symbol: "𝅗𝅥" },
  { div: "quarter", label: "Quarter", symbol: "♩" },
  { div: "eighth", label: "8th", symbol: "♪" },
  { div: "sixteenth", label: "16th", symbol: "♬" },
  { div: "thirtySecond", label: "32nd", symbol: "𝅘𝅥𝅰" },
]

const NOTE_DURATIONS: { value?: SlashDuration; label: string }[] = [
  { value: "quarter", label: "Quarter" },
  { value: "eighth", label: "Eighth" },
  { value: "sixteenth", label: "Sixteenth" },
  { label: "Grid" },
]

const CHORD_ROOTS = ["C", "D", "E", "F", "G", "A", "B"]

const ACCIDENTAL_KEYS = [
  { value: "", label: "Natural", glyph: ACCIDENTAL_GLYPHS.natural },
  { value: "#", label: "Sharp", glyph: ACCIDENTAL_GLYPHS.sharp },
  { value: "b", label: "Flat", glyph: ACCIDENTAL_GLYPHS.flat },
]

const EXT_CYCLES: { label: string; variants: string[] }[] = [
  { label: "5", variants: ["b5", "#5"] },
  { label: "9", variants: ["b9", "#9", "b9#9"] },
  { label: "11", variants: ["b11", "#11"] },
  { label: "13", variants: ["b13", "#13"] },
  { label: "6/9", variants: ["6/9"] },
  { label: "no3", variants: ["no3"] },
  { label: "no5", variants: ["no5"] },
  { label: "add2", variants: ["add2"] },
  { label: "add4", variants: ["add4"] },
  { label: "add11", variants: ["add11"] },
  { label: "add13", variants: ["add13"] },
]

const QUALITIES = [
  { value: "maj", label: "maj" },
  { value: "min", label: "min" },
  { value: "dom7", label: "7" },
  { value: "maj7", label: "maj7" },
  { value: "min7", label: "m7" },
  { value: "dim", label: "dim" },
  { value: "aug", label: "aug" },
  { value: "hdim7", label: "m7b5" },
  { value: "sus4", label: "sus4" },
  { value: "sus2", label: "sus2" },
  { value: "6", label: "6" },
  { value: "9", label: "9" },
]

const prettyAccidentals = (text: string) => text.replaceAll("b", "♭").replaceAll("#", "♯")

const ADVANCED_KEYS: { token: string; label: string; variants?: string[] }[] = [
  ...EXT_CYCLES.flatMap(({ label, variants }) => [
    ...(mobileUpperDegree(label) ? [{ token: label, label }] : []),
    ...variants.filter((token) => token !== "b9#9" && token !== "6/9")
      .map((token) => ({ token, variants, label: prettyAccidentals(token) })),
  ]),
  { token: "add9", variants: ["add9"], label: "add9" },
  ...CHORD_QUALITIES.filter((quality) =>
    !mobileUpperDegree(quality) && !isBuilderQuality(quality) && !isAddQuality(quality))
    .map((token) => ({ token, label: prettyAccidentals(getQualitySymbol(token)) })),
]

interface TouchControlsProps {
  compact?: boolean
}

type ChordDraft = {
  slotId: string
  root: string
  accidental: string
  extensions: string[]
  bass?: string
  origin?: { chart: ChartState["chart"]; selection: ChartState["ui"]["selection"] }
}

export function TouchControls({ compact = false }: TouchControlsProps) {
  const [rootDraft, setRootDraft] = useState<ChordDraft | null>(null)

  const selection = useChartStore((s) => s.ui.selection)
  const readOnly = useChartStore((s) => s.ui.readOnly)
  const editMode = useChartStore((s) => s.ui.editMode)
  const setBeatDivision = useChartStore((s) => s.setBeatDivision)
  const setSlashDuration = useChartStore((s) => s.setSlashDuration)
  const updateSlot = useChartStore((s) => s.updateSlot)
  const setSlotChord = useChartStore((s) => s.setSlotChord)
  const setSlotNashville = useChartStore((s) => s.setSlotNashville)
  const setActiveInput = useChartStore((s) => s.setActiveInput)
  const showToast = useChartStore((s) => s.showToast)
  const undo = useChartStore((s) => s.undo)
  const redo = useChartStore((s) => s.redo)
  const canUndo = useChartStore((s) => s.canUndo())
  const canRedo = useChartStore((s) => s.canRedo())
  const chart = useChartStore((s) => s.chart)

  const currentSection = chart.sections.find((s) => s.id === selection?.sectionId)
  const currentMeasure = currentSection?.measures.find((m) => m.id === selection?.measureId)
  const currentBeat = currentMeasure?.beats.find((b) => b.id === selection?.beatId)
  const currentSlot = (() => {
    if (!selection?.slotId || !currentBeat) return null
    return currentBeat.slots.find((s) => s.id === selection.slotId) ?? null
  })()
  const currentDiv = currentBeat?.division ?? "quarter"
  const currentArt = currentSlot?.slash.articulation ?? "none"
  const isRest = currentSlot?.slash.rest ?? false
  const isTied = currentSlot?.slash.tied ?? false
  const duration = currentSlot?.slash.duration
  const rhythm = editMode === "rhythm" && currentMeasure && currentSection && currentSlot
    ? measureRhythm(currentMeasure, measureMeter(currentSection, currentMeasure)) : null
  const covered = !!currentSlot && rhythm?.slots.get(currentSlot.id)?.covered
  const canEditSlash = !readOnly && !!currentSlot && !covered
  const stemDir = currentSlot?.slash.stemDirection ?? "up"
  const isNC = currentSlot?.noChord ?? false
  const isNashville = chart.meta.notationDisplay === "nashville"
  const numericSource = !compact && (isNashville || !currentSlot?.chord) ? currentSlot?.nashvilleChord : null
  const numericChord = isNC ? null : numericSource
  const writtenChord = numericChord ? nashvilleToChord(numericChord, chart.meta.key) : isNC ? null : currentSlot?.chord
  const draft = !readOnly && !writtenChord && rootDraft?.slotId === currentSlot?.id &&
    (compact || (rootDraft?.origin?.chart === chart && rootDraft.origin.selection === selection))
    ? rootDraft : null
  if (rootDraft && !draft) setRootDraft(null)
  const chordRoot = draft?.root ?? ""
  const chordAcc = draft?.accidental ?? ""
  const chordExts = draft?.extensions ?? []
  const activeRoot = draft?.root ?? writtenChord?.root[0]
  const activeAccidental = draft?.accidental ?? writtenChord?.root.slice(1)
  const currentChordText = isNC ? "N.C." : writtenChord ? formatChord(writtenChord) : ""
  const canSelectQuality = !readOnly && !!currentSlot && !!(draft || writtenChord)

  const inheritedChord = (!writtenChord && !isNC && selection?.slotId)
    ? getInheritedChord(chart, selection.sectionId, selection.measureId!, selection.beatId!, selection.slotId)
    : null
  const displayChordText = currentChordText || (inheritedChord ? formatChord(inheritedChord.chord) : "")
  const isInherited = !currentChordText && !!inheritedChord

  const handleDivision = (div: Division) => {
    if (!selection?.beatId || !selection.sectionId || !selection.measureId) return
    setBeatDivision(selection.sectionId, selection.measureId, selection.beatId, div)
  }

  const handleDuration = (next?: SlashDuration) => {
    if (!selection?.measureId || !selection.beatId || !selection.slotId) return
    setSlashDuration(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, next)
  }

  const handleRest = () => {
    if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    if (!currentSlot) return
    updateSlot(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
      slash: { ...currentSlot.slash, rest: !currentSlot.slash.rest },
    })
  }

  const handleTie = () => {
    if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    if (!currentSlot) return
    updateSlot(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
      slash: { ...currentSlot.slash, tied: !currentSlot.slash.tied },
    })
  }

  const handleArticulation = (art: string) => {
    if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    if (!currentSlot) return
    const toggled = currentSlot.slash.articulation === art ? "none" : art
    updateSlot(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
      slash: { ...currentSlot.slash, articulation: toggled },
    })
  }

  const handleStemFlip = () => {
    if (!selection?.beatId || !selection.sectionId || !selection.measureId) return
    const chart = useChartStore.getState().chart
    const sec = chart.sections.find((s) => s.id === selection.sectionId)
    const mea = sec?.measures.find((m) => m.id === selection.measureId)
    const beat = mea?.beats.find((b) => b.id === selection.beatId)
    if (!beat) return
    const newDir = beat.slots[0]?.slash.stemDirection === "up" ? "down" : "up"
    for (const slot of beat.slots) {
      updateSlot(selection.sectionId, selection.measureId, selection.beatId, slot.id, {
        slash: { ...slot.slash, stemDirection: newDir },
      })
    }
  }

  const isLiveChordSelection = () => {
    if (compact) return true
    const live = useChartStore.getState()
    return live.ui.selection === selection && live.chart === chart &&
      !live.ui.readOnly && live.ui.editMode === "chord"
  }

  const editWrittenChord = (edit: (chord: Chord) => Chord, kind: "harmony" | "bass" = "harmony") => {
    if (!writtenChord || !selection?.slotId || !selection.measureId || !selection.beatId) return
    const { sectionId, measureId, beatId, slotId } = selection
    const chord = edit(writtenChord)
    if (!numericChord) {
      const { bassOnly, ...fullChord } = chord
      const nextChord = bassOnly && !compact && kind === "harmony" ? fullChord : chord
      setSlotChord(sectionId, measureId, beatId, slotId, nextChord)
      return
    }
    setSlotNashville(sectionId, measureId, beatId, slotId, {
      ...numericChord,
      degree: chord.root === writtenChord.root ? numericChord.degree : chordToNashville(chord, chart.meta.key).degree,
      quality: chord.quality === writtenChord.quality ? numericChord.quality : chord.quality,
      extensions: chord.extensions,
    })
  }

  const changeWrittenRoot = (root: string) => {
    if (writtenChord?.root !== root) editWrittenChord((chord) => ({ ...chord, root }))
  }

  const handleRoot = (root: string) => {
    if (readOnly || !currentSlot || !isLiveChordSelection()) return
    if (writtenChord) {
      if (root !== activeRoot) changeWrittenRoot(root)
      return
    }
    setRootDraft({
      slotId: currentSlot.id, root, accidental: "", extensions: [],
      origin: compact ? undefined : { selection, chart },
    })
  }

  const handleAccidental = (accidental: string) => {
    if (readOnly || !isLiveChordSelection()) return
    if (writtenChord && activeRoot) changeWrittenRoot(activeRoot + accidental)
    else if (draft) setRootDraft({ ...draft, accidental })
  }

  const handleChordSelect = (quality: string, partials?: { extensions?: string[] }) => {
    if (!isLiveChordSelection() || !canSelectQuality || !selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    const { sectionId, measureId, beatId, slotId } = selection

    if (!draft) {
      if (!writtenChord) return
      const sameExtensions = !partials ||
        JSON.stringify(partials.extensions ?? []) === JSON.stringify(writtenChord.extensions ?? [])
      if (writtenChord.quality === quality && sameExtensions) return
      editWrittenChord((chord) => ({ ...chord, quality, ...partials }))
      return
    }

    const chord = {
      root: draft.root + draft.accidental,
      quality,
      extensions: draft.extensions.length ? draft.extensions : undefined,
      ...(draft.bass && { bass: draft.bass }),
      ...partials,
    }
    let updated: boolean
    if (numericSource) {
      updated = updateSlot(sectionId, measureId, beatId, slotId, { nashvilleChord: chordToNashville(chord, chart.meta.key), noChord: false })
    } else if (isNC) updated = updateSlot(sectionId, measureId, beatId, slotId, { chord, noChord: false })
    else updated = setSlotChord(sectionId, measureId, beatId, slotId, chord)
    if (!updated) return
    if (compact) showToast(formatChord(chord), "info")
    setRootDraft(null)
  }

  const handleClearChord = () => {
    if (!isLiveChordSelection() || !selection?.slotId || !selection.measureId || !selection.beatId) return
    const { sectionId, measureId, beatId, slotId } = selection
    if (compact) setSlotChord(sectionId, measureId, beatId, slotId, null)
    else if (currentSlot?.chord || currentSlot?.nashvilleChord || isNC) {
      updateSlot(sectionId, measureId, beatId, slotId, { chord: null, nashvilleChord: null, noChord: false })
    }
    setRootDraft(null)
    if (compact) showToast("Chord cleared", "info")
  }

  const handleNoChord = () => {
    if (!isLiveChordSelection() || !selection?.slotId || !selection.measureId || !selection.beatId || !currentSlot) return
    const newNC = !currentSlot.noChord
    const updated = updateSlot(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
      noChord: newNC,
      chord: newNC ? null : currentSlot.chord,
    })
    if (!updated) return
    if (compact) showToast(newNC ? "N.C." : "N.C. removed", "info")
    else setRootDraft(null)
  }

  const activeExtensions = draft?.extensions ?? writtenChord?.extensions ?? []
  const changePartials = (next: { quality?: string; extensions?: string[] }) => {
    const extensions = next.extensions?.length ? next.extensions : undefined
    if (next.quality) handleChordSelect(next.quality, { extensions })
    else if (draft && isLiveChordSelection()) setRootDraft({ ...draft, extensions: extensions ?? [] })
  }

  const bass = draft?.bass ?? writtenChord?.bass ?? ""
  const bassUnavailable = isNashville || !!numericSource

  const changeBass = (value: string) => {
    if (!isLiveChordSelection() || bassUnavailable || value === bass) return
    if (draft) setRootDraft({ ...draft, bass: value || undefined })
    else if (writtenChord) {
      editWrittenChord((chord) => {
        if (value) return { ...chord, bass: value }
        const { bass: _bass, bassOnly: _bassOnly, ...rootChord } = chord
        return rootChord
      }, "bass")
    } else if (value && inheritedChord && selection?.slotId && selection.measureId && selection.beatId) {
      useChartStore.getState().applyRawChordEntry(
        selection.sectionId, selection.measureId, selection.beatId, selection.slotId, `/${value}`, false
      )
    }
  }

  // Sizing classes based on compact mode. Non-compact is the mobile keyboard —
  // its buttons are sized to the 44px minimum touch target (WCAG 2.5.5). Compact
  // is the desktop sidebar (mouse), so it can stay dense.
  const btnH = compact ? "h-7" : "h-11"
  const btnHLg = compact ? "h-8" : "h-12"
  const btnHSm = compact ? "h-6" : "h-11"
  const gap = compact ? "gap-1" : "gap-1.5"
  const pad = compact ? "p-1.5" : "p-2"
  const space = compact ? "space-y-1.5" : "space-y-2"
  const textSm = compact ? "text-[9px]" : "text-xs"
  const textBase = compact ? "text-xs" : "text-sm"
  const symbolSize = compact ? "text-sm" : "text-base"

  const btnClass = `touch-ctrl-btn flex items-center justify-center rounded-md bg-muted text-foreground ${textBase} font-medium active:bg-brand active:text-brand-foreground transition-colors`
  const btnActiveClass = `touch-ctrl-btn flex items-center justify-center rounded-md bg-brand text-brand-foreground ${textBase} font-medium`

  const rootKeys = (
    <>
      {CHORD_ROOTS.map((root) => (
        <button
          key={root}
          className={`${root === activeRoot ? btnActiveClass : btnClass} ${btnH}`}
          onClick={() => handleRoot(root)}
          disabled={readOnly || !currentSlot}
          aria-pressed={root === activeRoot}
        >
          {root}
        </button>
      ))}
      {ACCIDENTAL_KEYS.map(({ value, label, glyph }) => (
        <button
          key={label}
          className={`${value === activeAccidental ? btnActiveClass : btnClass} ${btnH}`}
          onClick={() => handleAccidental(value)}
          disabled={readOnly || !activeRoot}
          aria-label={label}
          aria-pressed={value === activeAccidental}
        >
          <span aria-hidden="true" className={`font-petaluma font-normal ${compact ? "text-xl/none" : "text-2xl/none"}`}>
            {glyph}
          </span>
        </button>
      ))}
    </>
  )

  const qualityKeys = (qualities: typeof QUALITIES) => qualities.map((q) => {
    const isCurrent = !draft && writtenChord?.quality === q.value
    return (
      <button
        key={q.value}
        className={isCurrent ? `${btnActiveClass} ${btnHSm} ${textSm}` : `${btnClass} ${btnHSm} ${textSm}`}
        onClick={() => handleChordSelect(q.value)}
        disabled={!canSelectQuality}
        aria-pressed={isCurrent}
      >
        {q.label}
      </button>
    )
  })

  if (!compact && editMode === "chord") {
    const quality = writtenChord?.quality
    const partials = { quality, extensions: activeExtensions }
    const upperDegree = mobileUpperDegree(quality)
    const legacyAug = isLegacyAugmentedTriad(quality, activeExtensions)
    const keys = mobileChordBuilder(quality)
    const naturalNinth = mobileNinthToRestore(quality, activeExtensions)
    const modifiers = [...activeExtensions, ...(bass ? [`/${bass}`] : [])]
    return (
      <div className="touch-controls mobile-chord-keys">
        <div className="mobile-chord-roots" role="group" aria-label="Roots and accidentals">
          {rootKeys}
          <span className="mobile-chord-draft" role="status">
            {chordRoot && `${prettyAccidentals(chordRoot + chordAcc)} → quality`}
          </span>
          <button type="button" className={`${btnClass} ${btnH} col-span-2`} onClick={undo} disabled={!canUndo}>Undo</button>
        </div>
        <div className="mobile-chord-options mobile-chord-quality" role="group" aria-label="Chord builder">
          {keys.map(({ key, pressed, next }) => {
            const restore = key === "9" ? naturalNinth : null
            const target = restore ?? next
            const change = target ? changeMobileQuality(partials, target, !!restore) : null
            return (
              <button
                key={key}
                type="button"
                className={`touch-ctrl-btn rounded-md ${btnH} ${textBase} font-medium transition-colors`}
                aria-pressed={pressed}
                disabled={!canSelectQuality || !change}
                onClick={() => { if (change) changePartials(change) }}
              >
                {key}
              </button>
            )
          })}
        </div>
        <details>
          <summary>
            <span>Extensions &amp; bass</span>
            {modifiers.length > 0 && <span className="mobile-chord-modifiers">{modifiers.map(prettyAccidentals).join(" ")}</span>}
          </summary>
          <div className="mobile-chord-options mobile-chord-advanced" role="group" aria-label="Extensions and bass options">
            {ADVANCED_KEYS.map(({ token, label, variants }) => {
              const active = quality === token || upperDegree === token || (token === "aug" && legacyAug) ||
                mobileExtensionPressed(activeExtensions, token === "69" ? "6/9" : token)
              const change = variants
                ? changeMobileExtension(partials, token, variants)
                : changeMobileQuality(partials, token)
              return (
                <button
                  key={token}
                  type="button"
                  className={`${active ? btnActiveClass : btnClass} ${btnH}${mobileUpperDegree(token) ? " col-start-1" : ""}`}
                  aria-pressed={active}
                  disabled={!canSelectQuality || !change}
                  onClick={() => { if (change) changePartials(change) }}
                >
                  {label}
                </button>
              )
            })}
            <div className="mobile-chord-bass">
              <label htmlFor="mobile-slash-bass">Slash bass / Over</label>
              {bassUnavailable && <span id="mobile-bass-note" className="sr-only">Not used in Nashville numbers</span>}
              <select
                id="mobile-slash-bass"
                value={bass}
                onChange={(event) => changeBass(event.target.value)}
                disabled={readOnly || bassUnavailable || (!canSelectQuality && !inheritedChord)}
                aria-describedby={bassUnavailable ? "mobile-bass-note" : undefined}
              >
                <option value="">No slash bass</option>
                {bass && !CHORD_SPELLINGS.some((pitch) => pitch === bass) && <option value={bass}>{prettyAccidentals(bass)}</option>}
                {CHORD_SPELLINGS.map((pitch) => <option key={pitch} value={pitch}>{prettyAccidentals(pitch)}</option>)}
              </select>
            </div>
          </div>
        </details>
        <details>
          <summary>Chord actions</summary>
          <div className="mobile-chord-actions">
            <button type="button" className={`${btnClass} ${btnH}`} disabled={readOnly || !currentSlot} onClick={handleClearChord}>Clear</button>
            <button type="button" className={`${isNC ? btnActiveClass : btnClass} ${btnH}`} aria-pressed={isNC} disabled={readOnly || !currentSlot} onClick={handleNoChord}>N.C.</button>
            <button type="button" className={`${btnClass} ${btnH}`} disabled={!canRedo} onClick={redo}>Redo</button>
          </div>
          <OptionalChordActions />
        </details>
      </div>
    )
  }

  return (
    <div className="touch-controls">
      {compact && (
        <div className="touch-ctrl-mode flex border-b">
          <button
            className={`touch-ctrl-mode-btn flex-1 py-1.5 text-sm font-semibold transition-colors ${
              editMode === "chord"
                ? "bg-brand text-brand-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => { useChartStore.getState().setEditMode("chord") }}
          >
            Chord
          </button>
          <button
            className={`touch-ctrl-mode-btn flex-1 py-1.5 text-sm font-semibold transition-colors ${
              editMode === "rhythm"
                ? "bg-brand text-brand-foreground"
                : "bg-muted text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => { useChartStore.getState().setEditMode("rhythm") }}
          >
            Rhythm
          </button>
        </div>
      )}

      {/* Current chord info */}
      {compact && (
        <div className="touch-ctrl-chord-info border-b px-2 py-1 text-center text-xs text-muted-foreground truncate">
          {displayChordText
            ? <span className={isInherited ? "opacity-50 italic" : "font-medium text-foreground"}>{displayChordText}{isInherited ? " (inh.)" : ""}</span>
            : selection ? "No chord" : "Select a beat"
          }
        </div>
      )}

      {/* Rhythm mode controls */}
      {editMode === "rhythm" && (
        <div className={`touch-ctrl-rhythm ${pad} ${space}`}>
          <div className="text-xs text-muted-foreground">Subdivision grid</div>
          <div role="group" aria-label="Subdivision grid" className={`touch-ctrl-row grid grid-cols-6 ${gap}`}>
            {DIVISIONS.map((d) => (
              <button
                key={d.div}
                aria-label={d.label}
                aria-pressed={currentDiv === d.div}
                disabled={readOnly || !currentBeat}
                className={currentDiv === d.div ? `${btnActiveClass} ${btnHLg}` : `${btnClass} ${btnHLg}`}
                onClick={() => handleDivision(d.div)}
              >
                <span className={symbolSize}>{d.symbol}</span>
              </button>
            ))}
          </div>

          <div className="text-xs text-muted-foreground">Note duration{covered ? " · Held from an earlier note" : ""}</div>
          <div role="group" aria-label="Note duration" className={`touch-ctrl-row grid grid-cols-4 ${gap}`}>
            {NOTE_DURATIONS.map(({ value, label }) => (
              <button
                key={label}
                aria-pressed={!!currentSlot && !covered && duration === value}
                disabled={!canEditSlash || (value !== undefined
                  ? !currentSlot || !rhythm?.canSet(currentSlot.id, value) : duration === undefined)}
                className={`${duration === value && canEditSlash ? btnActiveClass : btnClass} ${btnH} disabled:opacity-50`}
                onClick={() => handleDuration(value)}
              >{label}</button>
            ))}
          </div>

          {/* Actions row */}
          <div className={`touch-ctrl-row grid grid-cols-6 ${gap}`}>
            <button className={`${isRest ? btnActiveClass : btnClass} ${btnH} disabled:opacity-50`} disabled={!canEditSlash || !!duration} onClick={handleRest}>Rest</button>
            <button className={`${isTied ? btnActiveClass : btnClass} ${btnH} disabled:opacity-50`} disabled={!canEditSlash || !!duration} onClick={handleTie}>Tie</button>
            <button className={stemDir === "down" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={handleStemFlip}>Flip</button>
            <button disabled={!canEditSlash} className={currentArt === "accent" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("accent")}>&gt;</button>
            <button disabled={!canEditSlash} className={currentArt === "staccato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("staccato")}>.</button>
            <button disabled={!canEditSlash} className={currentArt === "marcato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("marcato")}>^</button>
          </div>

          {/* Tools row */}
          <div className={`touch-ctrl-row grid grid-cols-5 ${gap}`}>
            <button disabled={!canEditSlash} className={currentArt === "legato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("legato")}>–</button>
            <button className={`${btnClass} ${btnH}`} onClick={() => setActiveInput("timesig")}>T.S.</button>
            <button className={`${btnClass} ${btnH}`} onClick={() => setActiveInput("keysig")}>Key</button>
            <button className={`${btnClass} ${btnH}`} onClick={undo}>Undo</button>
            <button className={`${btnClass} ${btnH}`} onClick={redo}>Redo</button>
          </div>
        </div>
      )}

      {/* Chord mode controls */}
      {compact && editMode === "chord" && (
        <div className={`touch-ctrl-chord ${pad} ${space}`}>
          {/* Current chord display */}
          <div className="touch-ctrl-chord-display flex items-center gap-2 rounded bg-muted px-2 py-1">
            <span className="text-xs font-medium text-foreground">
              {chordRoot
                ? `${chordRoot}${chordAcc}${chordExts.length ? chordExts.join("") : ""} → quality`
                : currentChordText
                  ? `Current: ${currentChordText}`
                  : isInherited
                    ? <span className="italic opacity-60">Inherited: {displayChordText}</span>
                    : "Select root..."}
            </span>
            {chordRoot && (
              <button className="ml-auto text-xs text-muted-foreground" onClick={() => setRootDraft(null)}>
                Clear
              </button>
            )}
          </div>

          {/* Root */}
          <div className="touch-ctrl-section-label px-1 text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">Root</div>
          <div className="touch-ctrl-row grid grid-cols-5 gap-1">
            {rootKeys}
          </div>

          <div className="touch-ctrl-divider h-px bg-border mx-1" />

          {/* Quality */}
          <div className="touch-ctrl-section-label px-1 text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">Quality</div>
          <div role="group" aria-label="Quality" className="touch-ctrl-row grid grid-cols-4 gap-1">
            {qualityKeys(QUALITIES)}
          </div>

          <div className="touch-ctrl-divider h-px bg-border mx-1" />

          {/* Extensions */}
          <div className="touch-ctrl-section-label px-1 text-[8px] font-semibold uppercase tracking-wider text-muted-foreground">
            Ext {chordExts.length > 0 && <span className="text-brand">{chordExts.join(" ")}</span>}
          </div>
          <div className="touch-ctrl-row grid grid-cols-4 gap-1">
            {EXT_CYCLES.map((cycle) => {
              const sourceExts = draft?.extensions ?? currentSlot?.chord?.extensions ?? []
              const activeVariant = sourceExts.find(e => cycle.variants.includes(e))
              const display = activeVariant || cycle.label
              const isActive = !!activeVariant
              return (
                <button
                  key={cycle.label}
                  className={isActive ? `${btnActiveClass} ${btnH} ${textSm}` : `${btnClass} ${btnH} ${textSm}`}
                  onClick={() => {
                    const variants = cycle.variants
                    const currentIdx = activeVariant ? variants.indexOf(activeVariant) : -1
                    let cleaned = sourceExts.filter(e => !variants.includes(e))
                    if (cycle.label === "no5") cleaned = cleaned.filter(e => e !== "b5" && e !== "#5")
                    if (cycle.label === "5") cleaned = cleaned.filter(e => e !== "no5")
                    const newExts = currentIdx < variants.length - 1
                      ? [...cleaned, variants[currentIdx + 1]]
                      : cleaned

                    if (draft) {
                      setRootDraft({ ...draft, extensions: newExts })
                    } else if (currentSlot?.chord && selection?.slotId && selection.sectionId && selection.measureId && selection.beatId) {
                      setSlotChord(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
                        ...currentSlot.chord,
                        extensions: newExts.length > 0 ? newExts : undefined,
                      })
                    }
                  }}
                >
                  {display}
                </button>
              )
            })}
          </div>

          {/* Clear chord / N.C. / undo/redo */}
          <div className={`touch-ctrl-row grid grid-cols-4 ${gap}`}>
            <button className={`${btnClass} ${btnHSm}`} onClick={handleClearChord}>Clear</button>
            <button
              className={currentSlot?.noChord ? `${btnActiveClass} ${btnHSm}` : `${btnClass} ${btnHSm}`}
              onClick={handleNoChord}
            >
              N.C.
            </button>
            <button className={`${btnClass} ${btnHSm}`} onClick={undo}>Undo</button>
            <button className={`${btnClass} ${btnHSm}`} onClick={redo}>Redo</button>
          </div>
        </div>
      )}
    </div>
  )
}
