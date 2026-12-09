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
let piano: any = null
let guitar: any = null
let bass: any = null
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

function selectChordVoicing(chord: Chord, index: number) {
  const written = generateWrittenVariants(chord)
  if (written) {
    const { label, notes } = written[index % written.length]
    return {
      label,
      midiNotes: notes.map(({ midi }) => midi),
      priorities: new Map(notes.map(({ midi, priority }) => [midi, priority])),
    }
  }

  const quality = chordQualityToVoicing(chord.quality)
  const pitchClasses = chordToPitchClasses(chord.root, chord.quality)
  const variants = generateVariants(chord.root, quality, pitchClasses, 10)
  const variant = variants[index % variants.length]

  const entry = variant.source === "library" && VOICING_LIBRARY.find((v) => v.id === variant.id)
  const realized = entry ? realizeVoicingFull(chord.root, entry, 3).map((n) => n.midi) : []
  const midiNotes = realized.length ? realized : variant.notes
    .map((pc) => noteToMidi(`${pc}4`))
    .filter((m): m is number => m != null)
  return { label: variant.label, midiNotes }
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
  // Resume from the tap before waiting on the samples.
  if (audioContext?.state === "suspended") {
    await audioContext.resume()
  }
  if (!loaded && loadingPromise) await loadingPromise
  if (!isCurrent() || !loaded || !audioContext || !bass) return null

  const chordInstrument = instrument === "piano" ? piano : guitar

  // Bass note: slash chord bass or root, in octave 2
  const bassRoot = chord.bass || chord.root
  const bassMidi = noteToMidi(`${bassRoot}2`)

  const { label, midiNotes, priorities } = selectChordVoicing(chord, voicingIndex)
  const chordMidiNotes = instrument === "guitar" ? adaptForGuitar(midiNotes, priorities) : midiNotes

  // Play bass note on bass instrument or add root to chord instrument
  let chordBassMidi: number | null = null
  if (bassMidi != null) {
    if (useBass) {
      bass.start({ note: bassMidi, velocity: 90, duration: 2.5 })
    } else {
      // Play root on the chord instrument in a lower octave
      chordBassMidi = noteToMidi(`${bassRoot}3`)
      if (chordBassMidi != null) {
        chordInstrument.start({ note: chordBassMidi, velocity: 85, duration: 2.5 })
      }
    }
  }

  // A written voicing can already contain the Bass-off note after octave fitting.
  const arpeggioNotes = priorities && chordBassMidi != null
    ? chordMidiNotes.filter((midi) => midi !== chordBassMidi)
    : chordMidiNotes
  const now = audioContext.currentTime
  const bassDelay = 0.05 // offset chord notes slightly after bass
  arpeggioNotes.forEach((midi, i) => {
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
