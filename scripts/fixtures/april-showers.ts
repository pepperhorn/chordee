import type { Chord } from "../../src/lib/schema"
import { createEmptyChart, createMeasure } from "../../src/lib/utils"

export function aprilShowers(optional = true, edges = false) {
  const chart = createEmptyChart()
  Object.assign(chart.meta, {
    title: "April Showers", key: "G", showKeySignature: true,
  })
  const section = chart.sections[0]
  section.id = "april"
  section.name = "Refrain"
  section.rehearsalMark = "A"
  section.measures.push(...Array.from({ length: 4 }, () => createMeasure()))
  for (const [index, measure] of section.measures.entries()) {
    measure.id = `april-bar-${index + 1}`
    measure.beats.forEach((beat, i) => {
      beat.id = `${measure.id}-beat-${i + 1}`
      beat.slots[0].id = `${beat.id}-slot`
    })
  }
  const put = (bar: number, beat: number, chord: Chord, groupId?: string) => {
    const slot = section.measures[bar - 1].beats[beat - 1].slots[0]
    if (groupId) slot.optional = { chord, groupId }
    else slot.chord = chord
  }
  put(1, 1, { root: "G", quality: "6" })
  put(1, 3, { root: "F", quality: "dom7" })
  put(2, 1, { root: "Bb", quality: "maj7" })
  put(3, 1, { root: "B", quality: "min7" })
  put(4, 1, { root: "C", quality: "maj7" })
  put(5, 1, { root: "D", quality: "dom7" })
  put(6, 1, { root: "E", quality: "min7" })
  put(7, 1, { root: "A", quality: "min7" })
  put(8, 1, { root: "G", quality: "6" })
  section.measures[0].keySignature = "Ab"
  section.measures[0].beats[3].dynamics = "mf"
  if (optional) {
    put(1, 3, { root: "F#", quality: "dim" }, "april-pair")
    put(1, 4, { root: "B", quality: "hdim7", bass: "F" }, "april-pair")
  }
  if (edges) {
    put(2, 2, { root: "G", quality: "dom7", extensions: ["#11"], bass: "Db" }, "single")
    put(2, 3, { root: "E", quality: "min7" }, "adjacent")
    put(2, 4, { root: "A", quality: "dom7" }, "inside-line")
    put(3, 1, { root: "D", quality: "min7" }, "inside-line")
    put(4, 4, { root: "Db", quality: "dom7", extensions: ["#11"] }, "wrap")
    put(5, 1, { root: "G", quality: "dom7", extensions: ["b9"], bass: "B" }, "wrap")
  }
  return chart
}

export function denseOptionalFixture(kind: "every-beat" | "every-bar") {
  const chart = aprilShowers(false)
  chart.meta.title = kind === "every-beat" ? "Optional chords on every beat" : "April pair in every bar"
  for (const bar of chart.sections[0].measures) {
    for (const [index, beat] of bar.beats.entries()) {
      if (kind === "every-bar" && index < 2) continue
      const chord: Chord = kind === "every-beat" ? { root: "Db", quality: "min7", bass: "Ab" }
        : index === 2 ? { root: "F#", quality: "dim" } : { root: "B", quality: "hdim7", bass: "F" }
      beat.slots[0].optional = { chord, groupId: bar.id }
    }
  }
  return chart
}

export function wideOptionalFixture(everyBeat = false) {
  const chart = aprilShowers(false)
  chart.meta.title = "April Showers — wide optional chord"
  for (const bar of chart.sections[0].measures) {
    for (const beat of bar.beats) {
      if (!everyBeat && beat.id !== "april-bar-4-beat-4") continue
      beat.slots[0].optional = {
        chord: { root: "Db", quality: "dom7", extensions: ["#9", "#11", "b13"], bass: "Ab" },
        groupId: bar.id,
      }
    }
  }
  return chart
}
