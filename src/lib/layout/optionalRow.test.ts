import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { aprilShowers } from "../../../scripts/fixtures/april-showers"
import { measurementCache } from "./cache"
import { computeLayout } from "./engine"
import { layoutConfig } from "./parity/fixtures"
import * as printWidths from "./printWidths"

beforeEach(() => {
  vi.spyOn(measurementCache, "measureInk").mockImplementation((text) => ({
    advance: text.length * 4, left: 0, right: text.length * 4, ascent: 8, descent: 2,
  }))
  vi.spyOn(measurementCache, "measureText").mockImplementation((text) => text.length * 4)
  vi.spyOn(printWidths, "printTextMeasurer").mockReturnValue((text) => text.length * 4)
  vi.spyOn(measurementCache, "measureRich").mockImplementation((items) =>
    items.reduce((sum, item) => sum + (item.text?.length ?? 0) * 4 + (item.extraWidth ?? 0), 0))
})
afterEach(() => vi.restoreAllMocks())

const charts = () => {
  const chart = aprilShowers(true, true)
  const primary = structuredClone(chart)
  for (const section of primary.sections) for (const bar of section.measures) for (const beat of bar.beats) {
    for (const slot of beat.slots) delete slot.optional
  }
  return { chart, primary }
}

describe("optional chord rows", () => {
  it.each(["full", "compact", "print"] as const)("leaves horizontal geometry and primary engraving unchanged in %s", (mode) => {
    const { chart, primary } = charts()
    const config = layoutConfig(chart, 390, mode === "print")
    if (mode === "compact") config.compact = { chordStyle: "compact", lyrics: true }
    const before = computeLayout(primary, config)
    const after = computeLayout(chart, config)
    let offset = 0
    for (const [index, line] of after.lines.entries()) {
      const old = before.lines[index]
      expect(line.elements).toEqual(old.elements)
      expect(line.ties).toEqual(old.ties)
      expect(line.y).toBe(old.y + offset)
      const extra = line.optionalRow?.height ?? 0
      expect(line.height).toBe(old.height + extra)
      offset += extra
    }
    expect(after.totalHeight).toBe(before.totalHeight + offset)
    expect(offset).toBeGreaterThan(0)
    expect(after.lines[0].optionalRow).toBeUndefined()
    expect(after.contentWidth).toBe(before.contentWidth)
  })

  it("keeps brackets attached and puts only continuation marks at a row break", () => {
    const { chart } = charts()
    const lines = computeLayout(chart, { ...layoutConfig(chart, 350), measuresPerLine: 4 }).lines
    const symptoms = lines.flatMap((line, index) => line.optionalRow?.items
      .filter((item) => item.groupId === "wrap")
      .map((item) => [index, item.glyphs[0].part, item.glyphs.at(-1)?.part]) ?? [])
    expect(symptoms).toEqual([[1, "open", "continuation"], [2, "continuation", "close"]])
  })

  it("numbers alternatives against the chart tonic rather than the bar's effective key", () => {
    const { chart } = charts()
    chart.meta.notationDisplay = "nashville"
    const { lines } = computeLayout(chart, layoutConfig(chart, 390))
    const options = lines.flatMap((line) => line.optionalRow?.items ?? [])
    expect(options.filter((item) => item.groupId === "april-pair").map((item) => item.text)).toEqual(["7°", "3ø7"])
  })
})
