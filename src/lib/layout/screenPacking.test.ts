import { afterEach, expect, it, vi } from "vitest"
import { SAMPLE_CHART } from "../sampleChart"
import { createEmptyChart } from "../utils"
import { measurementCache } from "./cache"
import { computeLayout } from "./engine"
import { layoutConfig } from "./parity/fixtures"

afterEach(() => vi.restoreAllMocks())

it("fits three bars when their drawn width fits without an inter-bar gap", () => {
  const chart = createEmptyChart()
  chart.meta.showKeySignature = false
  const section = chart.sections[0]
  section.showTimeSignature = "never"
  section.measures.pop()
  for (const bar of section.measures) {
    bar.beats[0].slots[0].chord = { root: "C", quality: "maj7" }
  }

  // Each bar needs 120 px. The 366 px content area fits three adjacent bars,
  // but not if packing charges two 8 px gaps that the SVG never draws.
  vi.spyOn(measurementCache, "measureRich").mockReturnValue(64)
  const { lines } = computeLayout(chart, layoutConfig(chart, 390))
  const rows = lines.map(({ elements }) => elements.filter((el) => el.type === "bar")).filter((row) => row.length)
  expect(rows.map((row) => row.length)).toEqual([3])
  expect(rows[0][2].x + rows[0][2].width).toBeCloseTo(378)
})

it("keeps the other Auto rows at container width when a lyric makes one bar oversized", () => {
  const chart = structuredClone(SAMPLE_CHART)
  chart.meta.showKeySignature = false
  for (const section of chart.sections) section.showTimeSignature = "never"
  vi.spyOn(measurementCache, "measureRich").mockImplementation((items) =>
    items.reduce((width, item) => width + item.text.length * 8, 0))
  vi.spyOn(measurementCache, "measureText").mockImplementation((text) => text.length * 10)
  const config = layoutConfig(chart, 390)
  const before = computeLayout(chart, config)
  const oversized = chart.sections[0].measures[2]
  oversized.beats[0].lyrics = "The falling leaves drift by my window tonight my love"
  const after = computeLayout(chart, config)
  const rows = after.lines.map(({ elements }) => elements.filter((el) => el.type === "bar")).filter((row) => row.length)
  expect(rows.find((row) => row.some(({ measureId }) => measureId === oversized.id))?.length).toBe(1)
  expect(after.contentWidth ?? config.containerWidth).toBe(390)
  expect(after.scale ?? 1).toBe(1)
  for (const row of rows) expect(row.at(-1)!.x + row.at(-1)!.width).toBeCloseTo(378)
  const positions = (layout: typeof after) => layout.lines
    .filter(({ sectionId }) => sectionId === chart.sections[1].id)
    .map(({ elements }) => elements.filter((el) => el.type === "bar").map(({ x, width }) => [x, width]))
  expect(positions(after)).toEqual(positions(before))
})
