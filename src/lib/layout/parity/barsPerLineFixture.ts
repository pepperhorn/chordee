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
