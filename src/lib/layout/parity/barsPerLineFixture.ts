import { SAMPLE_CHART } from "../../sampleChart"
import { keyChangeFixture } from "./keyChangeFixture"

export { fineRomanceFixture } from "./compactFixtures"

export function meterSpacingFixture() {
  const chart = keyChangeFixture()
  chart.meta.title = "Meter spacing study"
  chart.meta.clefDisplay = "section"
  const [verse, bridge] = chart.sections
  const bar = verse.measures[1]
  bar.timeSignature = { beats: 3, beatUnit: 4 }
  bar.beats.pop()
  verse.measures[2].timeSignature = { beats: 4, beatUnit: 4 }
  bridge.showTimeSignature = "always"
  return chart
}


export function oversizedLyricFixture() {
  const chart = structuredClone(SAMPLE_CHART)
  chart.meta.title = "Autumn Leaves – long lyric"
  const bar = chart.sections[0].measures[2]
  bar.id = "oversized-lyric-bar"
  bar.beats[0].lyrics = "The falling leaves drift by my window tonight my love"
  return chart
}
