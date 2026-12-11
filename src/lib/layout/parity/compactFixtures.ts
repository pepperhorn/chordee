import { createEmptyChart, createMeasure, createSection } from "../../utils"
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
