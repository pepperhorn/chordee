import { useState } from "react"
import { ACCIDENTAL_GLYPHS } from "@/lib/keySignature"
import { useChartStore } from "@/lib/store"
import { formatChord, getInheritedChord } from "@/lib/utils"
import type { Division } from "@/lib/schema"

const DIVISIONS: { div: Division; label: string; symbol: string }[] = [
  { div: "whole", label: "Whole", symbol: "𝅝" },
  { div: "half", label: "Half", symbol: "𝅗𝅥" },
  { div: "quarter", label: "Quarter", symbol: "♩" },
  { div: "eighth", label: "8th", symbol: "♪" },
  { div: "sixteenth", label: "16th", symbol: "♬" },
  { div: "thirtySecond", label: "32nd", symbol: "𝅘𝅥𝅰" },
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

interface TouchControlsProps {
  compact?: boolean
}

type ChordDraft = {
  slotId: string
  root: string
  accidental: string
  extensions: string[]
}

export function TouchControls({ compact = false }: TouchControlsProps) {
  const [rootDraft, setRootDraft] = useState<ChordDraft | null>(null)

  const selection = useChartStore((s) => s.ui.selection)
  const readOnly = useChartStore((s) => s.ui.readOnly)
  const editMode = useChartStore((s) => s.ui.editMode)
  const setBeatDivision = useChartStore((s) => s.setBeatDivision)
  const updateSlot = useChartStore((s) => s.updateSlot)
  const setSlotChord = useChartStore((s) => s.setSlotChord)
  const setActiveInput = useChartStore((s) => s.setActiveInput)
  const showToast = useChartStore((s) => s.showToast)
  const undo = useChartStore((s) => s.undo)
  const redo = useChartStore((s) => s.redo)
  const chart = useChartStore((s) => s.chart)

  const currentBeat = (() => {
    if (!selection?.beatId) return null
    const sec = chart.sections.find((s) => s.id === selection.sectionId)
    const mea = sec?.measures.find((m) => m.id === selection.measureId)
    return mea?.beats.find((b) => b.id === selection.beatId) ?? null
  })()
  const currentSlot = (() => {
    if (!selection?.slotId || !currentBeat) return null
    return currentBeat.slots.find((s) => s.id === selection.slotId) ?? null
  })()
  const currentDiv = currentBeat?.division ?? "quarter"
  const currentArt = currentSlot?.slash.articulation ?? "none"
  const isRest = currentSlot?.slash.rest ?? false
  const isTied = currentSlot?.slash.tied ?? false
  const stemDir = currentSlot?.slash.stemDirection ?? "up"
  const isNC = currentSlot?.noChord ?? false
  const writtenChord = isNC ? null : currentSlot?.chord
  const draft = !readOnly && !writtenChord && rootDraft?.slotId === currentSlot?.id ? rootDraft : null
  if (rootDraft && !draft) setRootDraft(null)
  const chordRoot = draft?.root ?? ""
  const chordAcc = draft?.accidental ?? ""
  const chordExts = draft?.extensions ?? []
  const activeRoot = draft?.root ?? writtenChord?.root[0]
  const activeAccidental = draft?.accidental ?? writtenChord?.root.slice(1)
  const currentChordText = isNC ? "N.C." : writtenChord ? formatChord(writtenChord) : ""
  const canSelectQuality = !readOnly && !!currentSlot && !!(draft || writtenChord)

  const inheritedChord = (!currentSlot?.chord && !isNC && selection?.slotId)
    ? getInheritedChord(chart, selection.sectionId, selection.measureId!, selection.beatId!, selection.slotId)
    : null
  const displayChordText = currentChordText || (inheritedChord ? formatChord(inheritedChord.chord) : "")
  const isInherited = !currentChordText && !!inheritedChord

  const handleDivision = (div: Division) => {
    if (!selection?.beatId || !selection.sectionId || !selection.measureId) return
    setBeatDivision(selection.sectionId, selection.measureId, selection.beatId, div)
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

  const changeWrittenRoot = (root: string) => {
    if (!writtenChord || writtenChord.root === root) return
    if (!selection?.slotId || !selection.measureId || !selection.beatId) return
    const { sectionId, measureId, beatId, slotId } = selection
    setSlotChord(sectionId, measureId, beatId, slotId, { ...writtenChord, root })
  }

  const handleRoot = (root: string) => {
    if (readOnly || !currentSlot) return
    if (writtenChord) {
      if (root !== activeRoot) changeWrittenRoot(root)
      return
    }
    setRootDraft({ slotId: currentSlot.id, root, accidental: "", extensions: [] })
  }

  const handleAccidental = (accidental: string) => {
    if (readOnly) return
    if (writtenChord && activeRoot) changeWrittenRoot(activeRoot + accidental)
    else if (draft) setRootDraft({ ...draft, accidental })
  }

  const handleChordSelect = (quality: string) => {
    if (!canSelectQuality || !selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    const { sectionId, measureId, beatId, slotId } = selection

    if (!draft) {
      if (!writtenChord || writtenChord.quality === quality) return
      setSlotChord(sectionId, measureId, beatId, slotId, { ...writtenChord, quality })
      return
    }

    const chord = {
      root: draft.root + draft.accidental,
      quality,
      extensions: draft.extensions.length ? draft.extensions : undefined,
    }
    if (isNC) updateSlot(sectionId, measureId, beatId, slotId, { chord, noChord: false })
    else setSlotChord(sectionId, measureId, beatId, slotId, chord)
    showToast(formatChord(chord), "info")
    setRootDraft(null)
  }

  const handleClearChord = () => {
    if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
    setSlotChord(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, null)
    setRootDraft(null)
    showToast("Chord cleared", "info")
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
  const modeBtnH = compact ? "py-1.5" : "min-h-[44px] py-2.5"

  const btnClass = `touch-ctrl-btn flex items-center justify-center rounded-md bg-muted text-foreground ${textBase} font-medium active:bg-brand active:text-brand-foreground transition-colors`
  const btnActiveClass = `touch-ctrl-btn flex items-center justify-center rounded-md bg-brand text-brand-foreground ${textBase} font-medium`

  return (
    <div className="touch-controls">
      {/* Mode toggle */}
      <div className="touch-ctrl-mode flex border-b">
        <button
          className={`touch-ctrl-mode-btn flex-1 ${modeBtnH} text-sm font-semibold transition-colors ${
            editMode === "chord"
              ? "bg-brand text-brand-foreground"
              : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => { useChartStore.getState().setEditMode("chord") }}
        >
          Chord
        </button>
        <button
          className={`touch-ctrl-mode-btn flex-1 ${modeBtnH} text-sm font-semibold transition-colors ${
            editMode === "rhythm"
              ? "bg-brand text-brand-foreground"
              : "bg-muted text-muted-foreground hover:text-foreground"
          }`}
          onClick={() => { useChartStore.getState().setEditMode("rhythm") }}
        >
          Rhythm
        </button>
      </div>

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
          {/* Subdivisions */}
          <div className={`touch-ctrl-row grid grid-cols-6 ${gap}`}>
            {DIVISIONS.map((d) => (
              <button
                key={d.div}
                className={currentDiv === d.div ? `${btnActiveClass} ${btnHLg}` : `${btnClass} ${btnHLg}`}
                onClick={() => handleDivision(d.div)}
              >
                <span className={symbolSize}>{d.symbol}</span>
              </button>
            ))}
          </div>

          {/* Actions row */}
          <div className={`touch-ctrl-row grid grid-cols-6 ${gap}`}>
            <button className={isRest ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={handleRest}>Rest</button>
            <button className={isTied ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={handleTie}>Tie</button>
            <button className={stemDir === "down" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={handleStemFlip}>Flip</button>
            <button className={currentArt === "accent" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("accent")}>&gt;</button>
            <button className={currentArt === "staccato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("staccato")}>.</button>
            <button className={currentArt === "marcato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("marcato")}>^</button>
          </div>

          {/* Tools row */}
          <div className={`touch-ctrl-row grid grid-cols-5 ${gap}`}>
            <button className={currentArt === "legato" ? `${btnActiveClass} ${btnH}` : `${btnClass} ${btnH}`} onClick={() => handleArticulation("legato")}>–</button>
            <button className={`${btnClass} ${btnH}`} onClick={() => setActiveInput("timesig")}>T.S.</button>
            <button className={`${btnClass} ${btnH}`} onClick={() => setActiveInput("keysig")}>Key</button>
            <button className={`${btnClass} ${btnH}`} onClick={undo}>Undo</button>
            <button className={`${btnClass} ${btnH}`} onClick={redo}>Redo</button>
          </div>
        </div>
      )}

      {/* Chord mode controls */}
      {editMode === "chord" && (
        <div className={`touch-ctrl-chord ${pad} ${space}`}>
          {/* Current chord display */}
          <div className="touch-ctrl-chord-display flex items-center gap-2 rounded bg-muted px-2 py-1">
            <span className={`${compact ? "text-xs" : "text-sm"} font-medium text-foreground`}>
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
          <div className={`touch-ctrl-section-label px-1 ${compact ? "text-[8px]" : "text-[9px]"} font-semibold uppercase tracking-wider text-muted-foreground`}>Root</div>
          <div className={`touch-ctrl-row grid ${compact ? "grid-cols-5" : "grid-cols-7"} gap-1`}>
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
          </div>

          <div className="touch-ctrl-divider h-px bg-border mx-1" />

          {/* Quality */}
          <div className={`touch-ctrl-section-label px-1 ${compact ? "text-[8px]" : "text-[9px]"} font-semibold uppercase tracking-wider text-muted-foreground`}>Quality</div>
          <div role="group" aria-label="Quality" className={`touch-ctrl-row grid ${compact ? "grid-cols-4" : "grid-cols-6"} gap-1`}>
            {QUALITIES.map((q) => {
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
            })}
          </div>

          <div className="touch-ctrl-divider h-px bg-border mx-1" />

          {/* Extensions */}
          <div className={`touch-ctrl-section-label px-1 ${compact ? "text-[8px]" : "text-[9px]"} font-semibold uppercase tracking-wider text-muted-foreground`}>
            Ext {chordExts.length > 0 && <span className="text-brand">{chordExts.join(" ")}</span>}
          </div>
          <div className={`touch-ctrl-row grid ${compact ? "grid-cols-4" : "grid-cols-6"} gap-1`}>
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
              onClick={() => {
                if (!selection?.slotId || !selection.sectionId || !selection.measureId || !selection.beatId) return
                if (!currentSlot) return
                const newNC = !currentSlot.noChord
                updateSlot(selection.sectionId, selection.measureId, selection.beatId, selection.slotId, {
                  noChord: newNC,
                  chord: newNC ? null : currentSlot.chord,
                })
                showToast(newNC ? "N.C." : "N.C. removed", "info")
              }}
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
