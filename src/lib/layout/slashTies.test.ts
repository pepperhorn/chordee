import { describe, expect, it } from "vitest"
import { createBeat, createEmptyChart } from "../utils"
import { DEFAULT_SPACING } from "./constants"
import { computeLayout } from "./engine"
import type { LayoutConfig } from "./types"

function fixture({ receiverRest = false, missingReceiver = false } = {}) {
  const chart = createEmptyChart()
  const section = chart.sections[0]
  const [one, two] = section.measures
  section.measures = missingReceiver ? [one] : [one, two]
  one.beats[0] = createBeat("whole")
  one.beats[0].slots[0].slash.tied = true
  two.beats[0].slots[0].slash.rest = receiverRest
  return { chart, one, two }
}

function layout(chart: ReturnType<typeof fixture>["chart"], measuresPerLine: number) {
  const config: LayoutConfig = {
    containerWidth: 600, measuresPerLine, spacing: DEFAULT_SPACING,
    fonts: { chord: "18px serif", lyric: "13px serif", section: "15px serif", rehearsal: "13px serif", dynamic: "13px serif" },
    chartKey: "C", notationDisplay: "chords", clefDisplay: "start", justification: "equal",
  }
  return computeLayout(chart, config)
}

describe("slash ties", () => {
  it("skips covered positions without removing them from the selection map", () => {
    const { chart, one, two } = fixture()
    const { lines, positionMap } = layout(chart, 2)
    const entry = (slotId: string) => positionMap.entries.find((p) => p.target.slotId === slotId)!
    const center = (slotId: string) => entry(slotId).rect.x + entry(slotId).rect.width / 2
    expect(positionMap.entries).toHaveLength(8)
    expect(lines.flatMap((line) => line.ties ?? [])).toEqual([{
      kind: "connected",
      from: { x: center(one.beats[0].slots[0].id), division: "whole" },
      to: { x: center(two.beats[0].slots[0].id), division: "quarter" },
    }])
  })

  it("puts split segments on the two rows so print can lay them out separately", () => {
    const { chart } = fixture()
    const [, first, second] = layout(chart, 1).lines
    const left = first.elements.find((el) => el.type === "bar")!
    const right = second.elements.find((el) => el.type === "bar")!
    expect(first.ties).toEqual([{ kind: "out", from: expect.any(Object), to: left.x + left.width - 2 }])
    expect(second.ties).toEqual([{ kind: "in", from: right.x + 2, to: expect.any(Object) }])
  })

  it.each([{ receiverRest: true }, { missingReceiver: true }])("drops a tie without a sounding receiver (%o)", (options) => {
    expect(layout(fixture(options).chart, 1).lines.flatMap(({ ties }) => ties ?? [])).toEqual([])
  })
})
