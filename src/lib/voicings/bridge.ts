import type { Chord } from "../schema"
import type { VoicingQuality } from "./types"
import { noteToMidi, midiToNote, pitchClass } from "./note-utils"

/**
 * Map chordee's Chord.quality values to chordl VoicingQuality.
 * Extended chords (9, 11, 13) map to their base seventh quality for voicing selection.
 */
const QUALITY_MAP: Record<string, VoicingQuality> = {
  maj: "maj7",
  min: "min7",
  dim: "dim7",
  aug: "dom7",
  maj7: "maj7",
  min7: "min7",
  dom7: "dom7",
  dim7: "dim7",
  hdim7: "m7b5",
  minmaj7: "maj7",
  aug7: "dom7",
  sus2: "sus4",
  sus4: "sus4",
  sus9: "sus4",
  add2: "maj7",
  add9: "maj7",
  "69": "6/9",
  "6": "maj6",
  min6: "min6",
  "9": "dom7",
  maj9: "maj7",
  min9: "min7",
  "11": "dom7",
  "13": "dom7",
  min11: "min7",
  min13: "min7",
  maj11: "maj7",
  maj13: "maj7",
  "11sus": "sus4",
  "13sus": "sus4",
}

export function chordQualityToVoicing(quality: string): VoicingQuality | undefined {
  return QUALITY_MAP[quality]
}

const QUALITY_INTERVALS: Record<string, number[]> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  maj7: [0, 4, 7, 11],
  min7: [0, 3, 7, 10],
  dom7: [0, 4, 7, 10],
  dim7: [0, 3, 6, 9],
  hdim7: [0, 3, 6, 10],
  minmaj7: [0, 3, 7, 11],
  aug7: [0, 4, 8, 10],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  "7sus": [0, 5, 7, 10],
  "9sus": [0, 5, 7, 10, 14],
  sus9: [0, 5, 7, 14],
  add2: [0, 2, 4, 7],
  add9: [0, 4, 7, 14],
  "69": [0, 4, 7, 9, 14],
  "6": [0, 4, 7, 9],
  min6: [0, 3, 7, 9],
  "9": [0, 4, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14],
  min9: [0, 3, 7, 10, 14],
  "11": [0, 4, 7, 10, 14, 17],
  "13": [0, 4, 7, 10, 14, 21],
  min11: [0, 3, 7, 10, 14, 17],
  min13: [0, 3, 7, 10, 14, 21],
  maj11: [0, 4, 7, 11, 14, 17],
  maj13: [0, 4, 7, 11, 14, 21],
  "11sus": [0, 5, 7, 10, 14, 17],
  "13sus": [0, 5, 7, 10, 14, 21],
}

/**
 * Build the chord tones as pitch classes for a given root + quality.
 * Used for generating inversions and algorithmic variants.
 * Returns notes in root position order.
 */
export function chordToPitchClasses(root: string, quality: string): string[] {
  const intervals = QUALITY_INTERVALS[quality] ?? QUALITY_INTERVALS.maj
  const rootMidi = noteToMidi(`${root}4`)
  if (rootMidi == null) return [root]

  return intervals.map((interval) => {
    const midi = rootMidi + interval
    return pitchClass(midiToNote(midi))
  })
}

// Match degrees by interval rather than pitch class. A #9 is not a minor third,
// and an added fourth is independent of an altered eleventh.
const ALTERATIONS = new Map<string, { replaces: number[]; adds: number[] }>([
  ["b5", { replaces: [6, 7, 8], adds: [6] }],
  ["#5", { replaces: [6, 7, 8], adds: [8] }],
  ["b9", { replaces: [14], adds: [13] }],
  ["#9", { replaces: [14], adds: [15] }],
  ["b9#9", { replaces: [14], adds: [13, 15] }],
  ["b11", { replaces: [17], adds: [16] }],
  ["#11", { replaces: [17], adds: [18] }],
  ["b13", { replaces: [21], adds: [20] }],
  ["#13", { replaces: [21], adds: [22] }],
])

const ADDITIONS = new Map<string, number[]>([
  ["add2", [2]],
  ["add4", [5]],
  ["add11", [17]],
  ["add13", [21]],
  ["6/9", [9, 14]],
])

export interface PlaybackTone {
  interval: number
  priority: number
}

export const TonePriority = {
  Chord: 0,
  Guide: 1,
  QualityExtension: 2,
  ExplicitExtension: 3,
} as const

/** Returns compound intervals and trim priorities, or undefined for legacy voicing. */
export function resolveWrittenTones(chord: Chord): PlaybackTone[] | undefined {
  const base = QUALITY_INTERVALS[chord.quality] ?? QUALITY_INTERVALS.maj
  const qualityTones = new Set(base.filter((i) =>
    i >= 12 || (chord.quality === "add2" && i === 2) || (chord.quality === "69" && i === 9)
  ))
  const added = new Set<number>()
  const replaced = new Set<number>()
  const altered = new Set<number>()
  const omitted = new Set<number>()

  for (const extension of chord.extensions ?? []) {
    const alteration = ALTERATIONS.get(extension)
    if (alteration) {
      alteration.replaces.forEach((i) => replaced.add(i))
      alteration.adds.forEach((i) => altered.add(i))
    }
    ADDITIONS.get(extension)?.forEach((i) => added.add(i))
    if (extension === "no3") [3, 4].forEach((i) => omitted.add(i))
    if (extension === "no5") [6, 7, 8].forEach((i) => omitted.add(i))
  }

  // Keep the fourth, fifth and minor seventh together on 7sus, even with no tensions.
  if (chord.quality !== "7sus" && !qualityTones.size && !added.size && !altered.size && !omitted.size) return undefined

  const unchanged = [...base, ...added].filter((i) => !replaced.has(i))
  const intervals = new Set([...unchanged, ...altered])
  return [...intervals]
    .filter((i) => !omitted.has(i))
    .sort((a, b) => a - b)
    .map((interval) => {
      if (altered.has(interval) || added.has(interval)) return { interval, priority: TonePriority.ExplicitExtension }
      if (qualityTones.has(interval)) return { interval, priority: TonePriority.QualityExtension }
      const guide = [3, 4, 10, 11].includes(interval)
      return { interval, priority: guide ? TonePriority.Guide : TonePriority.Chord }
    })
}
