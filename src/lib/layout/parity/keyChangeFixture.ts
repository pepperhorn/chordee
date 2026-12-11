import { createEmptyChart, createMeasure } from "../../utils"

export function keyChangeFixture(withChanges = true) {
  const chart = createEmptyChart()
  Object.assign(chart.meta, {
    title: "Key signature study", key: "Eb", showClef: true, showKeySignature: true, notationDisplay: "both",
  })
  const verse = chart.sections[0]
  const bridge = { ...verse, id: "bridge", name: "Bridge" }
  const outro = { ...verse, id: "outro", name: "Outro" }
  chart.sections = [verse, bridge, outro]
  const roots = ["Eb", "Bb", "Ab", "F", "G", "D"]
  let bar = 0
  for (const [s, section] of chart.sections.entries()) {
    section.measures = Array.from({ length: [12, 8, 4][s] }, (_, i) => {
      bar++
      const meter = { beats: bar === 9 || bar === 13 ? 3 : 4, beatUnit: 4 as const }
      const measure = createMeasure(meter)
      measure.id = `key-study-${bar}`
      measure.beats[0].slots[0].chord = { root: roots[i % roots.length], quality: "dom7" }
      if (bar === 9) {
        measure.barlineStart = "repeatStart"
        measure.repeatRegionId = "key-study-repeat"
        measure.timeSignature = meter
        if (withChanges) measure.keySignature = "Ab"
      }
      if (bar === 10) {
        measure.barlineEnd = "repeatEnd"
        measure.timeSignature = meter
      }
      if (bar === 13 || bar === 14) measure.timeSignature = meter
      if (bar === 17 && withChanges) measure.keySignature = "C"
      return measure
    })
  }
  return chart
}
