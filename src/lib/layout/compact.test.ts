import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { measurementCache } from "./cache"
import { computeLayout } from "./engine"
import { layoutConfig, tieFixture } from "./parity/fixtures"
import { fineRomanceFixture, timeChangeFixture } from "./parity/compactFixtures"

beforeEach(() => {
  vi.spyOn(measurementCache, "measureText").mockImplementation((text) => text.length * 6)
  vi.spyOn(measurementCache, "measureInk").mockImplementation((text) => ({
    advance: text.length * 7, left: 0, right: text.length * 7, ascent: 11, descent: 2,
  }))
  vi.spyOn(measurementCache, "measureRich").mockImplementation((items) =>
    items.reduce((sum, item) => sum + (item.text?.length ?? 0) * 7 + (item.extraWidth ?? 0), 0))
})
afterEach(() => vi.restoreAllMocks())

describe("Compact layout", () => {
  it.each([360, 390, 430])("packs equal bars and keeps only the opening stub at %d", (width) => {
    const chart = fineRomanceFixture()
    const result = computeLayout(chart, { ...layoutConfig(chart, width), compact: { chordStyle: "compact", lyrics: false } })
    const rows = result.lines.map(({ elements }) => elements.filter((bar) => bar.type === "bar")).filter((bars) => bars.length)
    expect(rows.map((bars) => bars.length)).toEqual(Array(8).fill(4))
    expect(rows.every((bars) => new Set(bars.map(({ width }) => width)).size === 1)).toBe(true)
    expect(rows.flat().filter(({ showClef }) => showClef)).toHaveLength(1)
    expect(rows.flat().flatMap(({ compact }) => compact?.events ?? [])).toHaveLength(0)
  })

  it("reserves a time override at its bar without another key stub", () => {
    const chart = timeChangeFixture()
    const id = chart.sections[1].measures[2].id
    const { lines } = computeLayout(chart, { ...layoutConfig(chart, 360), compact: { chordStyle: "compact", lyrics: false } })
    const bar = lines.flatMap(({ elements }) => elements).find((bar) => bar.type === "bar" && bar.measureId === id)
    expect(bar).toMatchObject({ timeSignature: { beats: 3, beatUnit: 4 }, showClef: false })
  })

  it("keeps a tie after the held slots of a whole note", () => {
    const { chart } = tieFixture()
    const { lines } = computeLayout(chart, { ...layoutConfig(chart, 390), compact: { chordStyle: "compact", lyrics: false } })
    expect(lines.flatMap(({ ties }) => ties ?? [])).toMatchObject([{ kind: "connected" }])
  })
})
