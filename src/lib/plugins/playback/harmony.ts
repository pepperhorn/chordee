import { nashvilleToChord } from "../../nashville"
import type { BeatSlot, ChartMeta, Chord } from "../../schema"
import type { ChartState } from "../../store"

export function harmonyKey(chord: Chord) {
  const extensions = [...new Set(chord.extensions)].sort()
  return JSON.stringify([chord.root, chord.quality, chord.bass || null, extensions])
}

export function slotChord(slot: BeatSlot, meta: Pick<ChartMeta, "key" | "notationDisplay">) {
  if (slot.noChord) return null
  // Both displays the absolute chord as its main row, just like Chords.
  return slot.nashvilleChord && (meta.notationDisplay === "nashville" || !slot.chord)
    ? nashvilleToChord(slot.nashvilleChord, meta.key)
    : slot.chord
}

export interface Harmony {
  chord: Chord
  key: string
}

export function selectedHarmony({ chart, ui: { selection } }: ChartState, includeInherited: boolean): Harmony | null {
  if (!selection?.slotId) return null
  const section = chart.sections.find(({ id }) => id === selection.sectionId)
  const measure = section?.measures.find(({ id }) => id === selection.measureId)
  const beat = measure?.beats.find(({ id }) => id === selection.beatId)
  const slot = beat?.slots.find(({ id }) => id === selection.slotId)
  if (!slot || slot.noChord) return null

  const chord = slotChord(slot, chart.meta) ?? (includeInherited ? inheritedChord(chart, slot) : null)
  return chord ? { chord, key: harmonyKey(chord) } : null
}

function inheritedChord(chart: ChartState["chart"], target: BeatSlot) {
  let chord: Chord | null = null
  for (const section of chart.sections) {
    for (const measure of section.measures) {
      for (const beat of measure.beats) {
        for (const slot of beat.slots) {
          if (slot === target) return chord
          chord = slot.noChord ? null : slotChord(slot, chart.meta) ?? chord
        }
      }
    }
  }
  return null
}
