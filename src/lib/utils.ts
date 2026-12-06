import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"
import { nanoid } from "nanoid"
import { DIVISIONS, QUALITY_SYMBOLS } from "./constants"
import type {
  Beat,
  BeatSlot,
  Chord,
  ChordChart,
  Division,
  Measure,
  Section,
  TimeSignature,
} from "./schema"

// ── Tailwind class merge utility ───────────────────────────────────────

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// ── ID generation ──────────────────────────────────────────────────────

export function generateId(): string {
  return nanoid(8)
}

// ── Deep clone ─────────────────────────────────────────────────────────

export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj))
}

// ── Factory Functions ──────────────────────────────────────────────────

export function createBeatSlot(): BeatSlot {
  return {
    id: generateId(),
    chord: null,
    nashvilleChord: null,
    noChord: false,
    slash: {
      articulation: "none",
      tied: false,
      rest: false,
      stem: false,
      stemDirection: "up",
    },
  }
}

export function createBeat(division: Division = "quarter"): Beat {
  const slotCount = DIVISIONS[division].slots
  return {
    id: generateId(),
    division,
    slots: Array.from({ length: slotCount }, () => createBeatSlot()),
  }
}

export function createMeasure(
  timeSignature: TimeSignature = { beats: 4, beatUnit: 4 }
): Measure {
  return {
    id: generateId(),
    barlineStart: "single",
    barlineEnd: "single",
    repeatStart: false,
    repeatEnd: false,
    repeatCount: 2,
    wholeRest: false,
    beats: Array.from({ length: timeSignature.beats }, () => createBeat()),
  }
}

export function createSection(name: string = "Intro"): Section {
  return {
    id: generateId(),
    name,
    timeSignature: { beats: 4, beatUnit: 4 },
    showTimeSignature: "auto",
    measures: Array.from({ length: 4 }, () => createMeasure()),
  }
}

function createChartId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()

  // Plain HTTP previews still have Web Crypto's secure random bytes.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function createEmptyChart(): ChordChart {
  return {
    version: "1.0",
    meta: {
      id: createChartId(),
      title: "Untitled",
      subtitle: "",
      composer: "",
      arranger: "",
      style: "",
      key: "C",
      tempo: 120,
      tempoDivisor: "quarter",
      tempoText: "",
      showTempo: true,
      notationDisplay: "chords",
      measuresPerLine: 4,
      clef: "treble",
      clefDisplay: "start",
      showClef: false,
      showKeySignature: true,
      copyright: "",
      footerText: "",
    },
    sections: [createSection("Intro")],
  }
}

// ── Formatting ─────────────────────────────────────────────────────────

export function formatChord(chord: Chord): string {
  // Bass-walk shorthand: show only "/Bb" — the carried-over root/quality is
  // implied by the preceding chord and intentionally not repeated.
  if (chord.bassOnly && chord.bass) return `/${chord.bass}`
  const quality = QUALITY_SYMBOLS[chord.quality] ?? chord.quality
  const ext = chord.extensions?.join("") ?? ""
  const bass = chord.bass ? `/${chord.bass}` : ""
  return `${chord.root}${quality}${ext}${bass}`
}

export function getQualitySymbol(quality: string): string {
  return QUALITY_SYMBOLS[quality] ?? quality
}

/**
 * Find the chord in effect at a given slot: the slot's own chord, or — if it
 * has none — the nearest chord on an earlier slot (document order). This lets
 * bass-only entry ("/Bb") move the bass of the current chord without having to
 * restate it on every beat. Slot ids are globally unique, so a single ordered
 * scan suffices. Returns null if nothing precedes the slot.
 */
export function findEffectiveChord(
  chart: ChordChart,
  slotId: string | undefined | null
): Chord | null {
  if (!slotId) return null
  return findChordAtSlot(chart, ({ slot }) => slot.id === slotId)?.chord ?? null
}

export function formatTimeSignature(ts: TimeSignature): string {
  return `${ts.beats}/${ts.beatUnit}`
}

// ── Rhythmic Spacing Helpers ───────────────────────────────────────────

export const RHYTHMIC_BASE_PX = 24

export function rhythmicSlotMin(division: Division): number {
  const slotCount = DIVISIONS[division].slots
  return (4 / slotCount) * RHYTHMIC_BASE_PX
}

export function measureMinWidth(measure: Measure): number {
  let total = 0
  for (const beat of measure.beats) {
    total += beat.slots.length * rhythmicSlotMin(beat.division)
  }
  return total + 24 // padding
}

/**
 * Find the inherited chord for a slot by walking backwards through
 * the chart from the given position. Returns the most recent non-null
 * chord to the left, or null if none exists.
 */
export function getInheritedChord(
  chart: ChordChart,
  sectionId: string,
  measureId: string,
  beatId: string,
  slotId: string
): { chord: Chord; inherited: boolean } | null {
  return findChordAtSlot(
    chart,
    ({ section, measure, beat, slot }) =>
      section.id === sectionId &&
      measure.id === measureId &&
      beat.id === beatId &&
      slot.id === slotId
  )
}

interface SlotContext {
  section: Section
  measure: Measure
  beat: Beat
  slot: BeatSlot
}

function findChordAtSlot(
  chart: ChordChart,
  isTarget: (context: SlotContext) => boolean
): { chord: Chord; inherited: boolean } | null {
  let effectiveChord: Chord | null = null

  for (const section of chart.sections) {
    for (const measure of section.measures) {
      for (const beat of measure.beats) {
        for (const slot of beat.slots) {
          if (isTarget({ section, measure, beat, slot })) {
            if (slot.noChord) return null
            if (slot.chord) return { chord: slot.chord, inherited: false }
            return effectiveChord
              ? { chord: effectiveChord, inherited: true }
              : null
          }
          if (slot.noChord) effectiveChord = null
          else if (slot.chord) effectiveChord = slot.chord
        }
      }
    }
  }
  return null
}

export function isMeasureSimple(measure: Measure): boolean {
  return measure.beats.every(
    (b) => b.division === "quarter" || b.division === "eighth"
  )
}
