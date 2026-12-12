import { Soundfont } from "smplr"
import type { Chord } from "@/lib/schema"
import {
  chordQualityToVoicing,
  chordToPitchClasses,
  realizeVoicingFull,
  generateVariants,
  noteToMidi,
  VOICING_LIBRARY,
} from "../../voicings"
import { generateWrittenVariants } from "../../voicings/variants"
import { TonePriority } from "../../voicings/bridge"

let audioContext: AudioContext | null = null
let piano: Soundfont | null = null
let guitar: Soundfont | null = null
let bass: Soundfont | null = null
let loaded = false
let loadingPromise: Promise<void> | null = null

export async function ensureLoaded(
  onLoadStart: () => void,
  onLoadEnd: () => void
): Promise<void> {
  if (loaded) return
  if (loadingPromise) return loadingPromise

  onLoadStart()

  loadingPromise = (async () => {
    audioContext = new AudioContext()
    const [p, g, b] = await Promise.all([
      new Soundfont(audioContext, { instrument: "acoustic_grand_piano" }).load,
      new Soundfont(audioContext, { instrument: "electric_guitar_jazz" }).load,
      new Soundfont(audioContext, { instrument: "acoustic_bass" }).load,
    ])
    piano = p
    guitar = g
    bass = b
    loaded = true
    onLoadEnd()
  })()

  return loadingPromise
}

export interface PlayChordResult {
  voicingLabel: string
}

type Voicing = { label: string; midiNotes: number[]; priorities?: Map<number, number> }

// Guitar practical range: E2 (40) to E5 (76), chord voicings mostly E3–B4
const GUITAR_RANGE = { min: 40, max: 76 }
const GUITAR_MAX_NOTES = 5 // 6 strings minus 1 for bass

function adaptForGuitar(midiNotes: number[], priorities?: Map<number, number>): number[] {
  // Fit the top of a written voicing first so compound tones stay above the root.
  const shift = priorities
    ? 12 * Math.min(0, Math.floor((GUITAR_RANGE.max - Math.max(...midiNotes)) / 12))
    : 0
  const adapted = new Map<number, number>()
  for (const note of midiNotes) {
    let midi = note + shift
    while (midi < GUITAR_RANGE.min) midi += 12
    while (midi > GUITAR_RANGE.max) midi -= 12
    adapted.set(midi, Math.max(adapted.get(midi) ?? 0, priorities?.get(note) ?? 0))
  }

  const sorted = [...adapted.keys()].sort((a, b) => a - b)
  if (sorted.length <= GUITAR_MAX_NOTES) return sorted
  if (priorities) {
    return [...adapted.entries()]
      .sort(([a, aPriority], [b, bPriority]) =>
        bPriority - aPriority || (aPriority >= TonePriority.QualityExtension ? b - a : a - b)
      )
      .slice(0, GUITAR_MAX_NOTES)
      .map(([midi]) => midi)
      .sort((a, b) => a - b)
  }

  return [
    ...sorted.slice(0, Math.ceil(GUITAR_MAX_NOTES / 2)),
    ...sorted.slice(-Math.floor(GUITAR_MAX_NOTES / 2)),
  ]
}

function chordVoicings(chord: Chord): Voicing[] {
  const written = generateWrittenVariants(chord)
  if (written) {
    return written.map(({ label, notes }) => ({
      label,
      midiNotes: notes.map(({ midi }) => midi),
      priorities: new Map(notes.map(({ midi, priority }) => [midi, priority])),
    }))
  }

  const root = noteToMidi(`${chord.root}4`)
  if (root == null) return []
  const quality = chordQualityToVoicing(chord.quality)
  const pitchClasses = chordToPitchClasses(chord.root, chord.quality)
  const midiNotes = pitchClasses
    .map((pc) => noteToMidi(`${pc}4`))
    .filter((m): m is number => m != null)
  const variants: Voicing[] = [{ label: "Root position", midiNotes }]
  for (const variant of generateVariants(chord.root, quality, pitchClasses, 10)) {
    if (variant.source !== "library") continue
    const entry = VOICING_LIBRARY.find(({ id }) => id === variant.id)
    if (entry) variants.push({ label: variant.label, midiNotes: realizeVoicingFull(chord.root, entry, 3).map(({ midi }) => midi) })
  }

  const rootPosition = midiNotes.map((midi) => midi < root ? midi + 12 : midi)
  const inversionLabels = ["1st inv", "2nd inv", "3rd inv"]
  for (let i = 1; i < rootPosition.length && i <= inversionLabels.length; i++) {
    variants.push({
      label: inversionLabels[i - 1],
      midiNotes: [...rootPosition.slice(i).map((midi) => midi - 12), ...rootPosition.slice(0, i)],
    })
  }
  return variants
}

function pitchSignature(notes: number[], bassMidi: number | null) {
  const classes = new Set(notes.map((midi) => midi % 12))
  if (bassMidi != null) classes.add(bassMidi % 12)
  return [...classes].sort((a, b) => a - b).join(",")
}

function audibleVoicings(chord: Chord, instrument: "piano" | "guitar", bassMidi: number | null, useBass: boolean) {
  const voicings = chordVoicings(chord).map(({ label, midiNotes, priorities }) => {
    const fitted = instrument === "guitar" ? adaptForGuitar(midiNotes, priorities) : midiNotes
    // A slash note must stay below the chord even when Bass is off.
    const aboveSlash = chord.bass && bassMidi != null
      ? fitted.map((note) => note + 12 * Math.max(0, Math.ceil((bassMidi - note) / 12)))
      : fitted
    return { label, midiNotes: [...new Set(aboveSlash)].filter((note) => useBass || note !== bassMidi) }
  })
  const first = voicings[0]
  if (!first) return voicings

  // Match the written voicing's fitted pitch classes, including the bass.
  const written = pitchSignature(first.midiNotes, bassMidi)
  const heard = new Set<string>()
  return voicings.filter(({ midiNotes }) => {
    if (pitchSignature(midiNotes, bassMidi) !== written) return false
    const signature = [...midiNotes].sort((a, b) => a - b).join(",")
    if (heard.has(signature)) return false
    heard.add(signature)
    return true
  })
}

/**
 * Play a chord voicing with bass note.
 *
 * @param chord - The chord from the chart schema
 * @param voicingIndex - Which voicing variant to use (cycles through available variants)
 * @param instrument - "piano" or "guitar" for the chord voicing instrument
 * @returns The voicing used, or null if the audition did not play
 */
export async function playChord(
  chord: Chord,
  voicingIndex: number,
  instrument: "piano" | "guitar",
  useBass: boolean = true,
  isCurrent: () => boolean = () => true
): Promise<PlayChordResult | null> {
  return playVoicing(chord, instrument, useBass, isCurrent, (root, bassMidi) => {
    const voicings = audibleVoicings(root === chord.root ? chord : { ...chord, root }, instrument, bassMidi, useBass)
    return voicings[voicingIndex % voicings.length]
  })
}

export function playGuitarFrame(
  chord: Chord,
  midiNotes: number[],
  label: string,
  useBass: boolean,
  isCurrent: () => boolean,
): Promise<PlayChordResult | null> {
  return playVoicing(chord, "guitar", useBass, isCurrent, () => ({ label, midiNotes }))
}

async function playVoicing(
  chord: Chord,
  instrument: "piano" | "guitar",
  useBass: boolean,
  isCurrent: () => boolean,
  chooseVoicing: (root: string, bassMidi: number | null) => Voicing | undefined,
): Promise<PlayChordResult | null> {
  // Resume from the tap before waiting on the samples.
  if (audioContext?.state === "suspended") {
    await audioContext.resume()
  }
  if (!loaded && loadingPromise) await loadingPromise
  const chordInstrument = instrument === "piano" ? piano : guitar
  if (!isCurrent() || !loaded || !audioContext || !bass || !chordInstrument) return null

  const root = chord.root === "B#" ? "C" : chord.root
  const bassRoot = chord.bass === "B#" ? "C" : chord.bass || root
  const bassMidi = noteToMidi(`${bassRoot}${useBass ? 2 : 3}`)
  const voicing = chooseVoicing(root, bassMidi)
  if (!voicing) return null
  const { label, midiNotes } = voicing

  if (bassMidi != null) {
    (useBass ? bass : chordInstrument).start({ note: bassMidi, velocity: useBass ? 90 : 85, duration: 2.5 })
  }

  const now = audioContext.currentTime
  const bassDelay = 0.05 // offset chord notes slightly after bass
  midiNotes.forEach((midi, i) => {
    chordInstrument.start({
      note: midi,
      velocity: 70,
      time: now + bassDelay + i * 0.05,
      duration: 2.0,
    })
  })

  return { voicingLabel: label }
}

export function stopAll(): void {
  piano?.stop()
  guitar?.stop()
  bass?.stop()
}
