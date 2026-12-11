import { DEFAULT_FONT_CONFIG } from "../../fonts"
import { createBeat, createEmptyChart, createMeasure, createSection } from "../../utils"
import type { Chord } from "../../schema"

const romanceA: Chord[][] = [
  [{ root: "Eb", quality: "6" }], [{ root: "E", quality: "dim7" }],
  [{ root: "F", quality: "min6" }], [{ root: "F#", quality: "dim7" }],
  [{ root: "G", quality: "min7" }], [{ root: "C", quality: "min7" }],
  [{ root: "F", quality: "min7" }], [{ root: "Bb", quality: "dom7" }],
]
const romanceC: Chord[][] = [
  [{ root: "Eb", quality: "6" }], [{ root: "Eb", quality: "dom7" }],
  [{ root: "Ab", quality: "maj7" }], [{ root: "A", quality: "hdim7" }, { root: "D", quality: "dom7" }],
  [{ root: "G", quality: "min7" }, { root: "C", quality: "dom7" }],
  [{ root: "F", quality: "min7" }, { root: "Bb", quality: "dom7" }],
  [{ root: "Eb", quality: "6" }], [{ root: "F", quality: "min7" }, { root: "Bb", quality: "dom7" }],
]

export function fineRomanceFixture() {
  const chart = createEmptyChart()
  Object.assign(chart.meta, { title: "A Fine Romance", key: "Eb", showClef: true })
  chart.sections = ["A", "B", "A", "C"].map((mark, index) => {
    const section = createSection("")
    section.rehearsalMark = mark
    section.measures = (index === 3 ? romanceC : romanceA).map((changes) => {
      const measure = createMeasure()
      for (const [i, chord] of changes.entries()) measure.beats[i * 2].slots[0].chord = chord
      return measure
    })
    return section
  })
  return chart
}

export function compactRhythmFixture() {
  const chart = createEmptyChart()
  chart.meta.title = "Compact rhythm"
  const section = chart.sections[0]
  const [flag, stop, anticipation, receiver] = section.measures
  flag.beats[0].slots[0].chord = { root: "C", quality: "maj7" }
  flag.beats[1] = createBeat("eighth")
  flag.beats[1].slots[0].slash.rest = true
  flag.beats[2].slots[0].slash.rest = true
  flag.beats[3].slots[0].slash.rest = true
  flag.beats[0].lyrics = "Cold and clear"

  stop.beats[0].slots[0].chord = { root: "F", quality: "min7" }
  stop.beats[0].slots[0].slash = { ...stop.beats[0].slots[0].slash, stem: true, articulation: "marcato" }
  stop.beats[1].slots[0].slash.rest = true
  stop.beats[2] = createBeat("half")
  stop.beats[2].slots[0].slash.rest = true

  anticipation.timeSignature = { beats: 5, beatUnit: 4 }
  anticipation.beats[0].slots[0].chord = { root: "Bb", quality: "dom7" }
  anticipation.beats[0].slots[0].slash = { ...anticipation.beats[0].slots[0].slash, stem: true, articulation: "marcato" }
  anticipation.beats[1].slots[0].slash.rest = true
  anticipation.beats[2] = createBeat("half")
  anticipation.beats.push(createBeat("eighth"))
  anticipation.beats[4].slots[1].slash = {
    ...anticipation.beats[4].slots[1].slash, articulation: "accent", tied: true,
  }
  receiver.timeSignature = { beats: 4, beatUnit: 4 }
  section.measures.push(createMeasure(), createMeasure())
  chart.sections.push(createSection("Plain"))
  return chart
}

export function longCompactChordsFixture() {
  const chart = createEmptyChart()
  chart.meta.title = "Compact long chords"
  const [one, two, three, four] = chart.sections[0].measures
  one.beats[0].slots[0].chord = { root: "F#", quality: "hdim7", bass: "C" }
  two.beats[0].slots[0].chord = { root: "Bb", quality: "dom7", extensions: ["#9", "b13"] }
  three.beats.forEach((beat, i) => {
    beat.slots[0].chord = { root: ["F#", "D", "Bb", "Ab"][i], quality: ["dim7", "min7", "dom7", "maj7"][i] }
  })
  four.beats[0].slots[0].chord = { root: "Eb", quality: "6" }
  return chart
}

export function timeChangeFixture() {
  const chart = fineRomanceFixture()
  chart.meta.title = "Compact time change"
  const bar = chart.sections[1].measures[2]
  bar.timeSignature = { beats: 3, beatUnit: 4 }
  bar.beats.pop()
  return chart
}

export function timingFixture() {
  const chart = fineRomanceFixture()
  for (const section of chart.sections) {
    section.measures.push(...section.measures.map((source) => {
      const bar = createMeasure()
      bar.beats.forEach((beat, index) => { beat.slots[0].chord = source.beats[index].slots[0].chord })
      return bar
    }))
  }
  return chart
}

export function reviewRhythmFixture() {
  const chart = createEmptyChart()
  chart.meta.title = "Compact review rhythm"
  const beamSection = chart.sections[0]
  const beamCases = [
    ["eighth", "up"], ["eighth", "down"], ["sixteenth", "up"], ["sixteenth", "down"],
  ] as const
  for (const [index, [division, direction]] of beamCases.entries()) {
    const beat = createBeat(division)
    beat.slots.forEach(({ slash }) => { slash.stemDirection = direction })
    beat.slots[1].slash.articulation = "marcato"
    beat.slots[0].chord = { root: "C", quality: "maj7" }
    beamSection.measures[index].beats[0] = beat
  }
  const tuplets = createSection("Tuplets")
  const tupletCases = [
    ["eighthTriplet", "down"], ["sixteenthTriplet", "down"], ["quarterTriplet", "up"], ["eighthTriplet", "up"],
  ] as const
  for (const [index, [division, direction]] of tupletCases.entries()) {
    const beat = createBeat(division)
    beat.slots.forEach(({ slash }) => { slash.stemDirection = direction })
    beat.slots[0].chord = { root: "F", quality: "min7" }
    tuplets.measures[index].beats[0] = beat
  }
  chart.sections.push(tuplets)
  return chart
}

export function reviewAccidentalFixture(musicFont: "Petaluma" | "Bravura" = "Petaluma") {
  const chart = createEmptyChart()
  chart.meta.title = `Accidentals — ${musicFont}`
  const notes: Chord[] = [
    { root: "Bb", quality: "dom7", extensions: ["#9", "b13"] },
    { root: "F#", quality: "min7", bass: "C#" },
    { root: "Eb", quality: "maj7", bass: "Bb" },
    { root: "C", quality: "dom7", extensions: ["b5"] },
    { root: "C", quality: "maj", bass: "Bb", bassOnly: true },
    { root: "C", quality: "maj", bass: "C#", bassOnly: true },
    { root: "F#", quality: "maj" },
    { root: "Bb", quality: "maj" },
  ]
  chart.sections[0].measures = notes.map((chord) => {
    const bar = createMeasure()
    bar.beats[0].slots[0].chord = chord
    return bar
  })
  return {
    ...chart,
    style: {
      schema: "chordee/user-style", version: 1,
      layout: { measuresPerLineMode: "auto", justification: "proportional" },
      fonts: { ...DEFAULT_FONT_CONFIG, clef: musicFont, chord: musicFont === "Bravura" ? "Georgia, serif" : DEFAULT_FONT_CONFIG.chord },
    },
  }
}
