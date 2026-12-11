import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { aprilShowers, denseOptionalFixture } from "../../../scripts/fixtures/april-showers"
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

const charts = (chart = aprilShowers(true, true)) => {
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

  it.each(["full-auto", "full-fixed", "compact", "print"] as const)("keeps dense symbols in their own beats at 0.75× or larger in %s", (mode) => {
    const { chart, primary } = charts(denseOptionalFixture("every-beat"))
    const config = mode === "print" ? layoutConfig(chart, 523.28, true, true) : layoutConfig(chart, 390)
    if (mode === "full-fixed") config.measuresPerLine = 4
    if (mode === "compact") config.compact = { chordStyle: "compact", lyrics: false }
    const before = computeLayout(primary, config)
    const after = computeLayout(chart, config)
    expect(after.lines.map(({ elements }) => elements)).toEqual(before.lines.map(({ elements }) => elements))
    expect(after.contentWidth).toBe(before.contentWidth)
    expect(after.scale).toBe(before.scale)
    const items = after.lines.flatMap(({ optionalRow }) => optionalRow?.items ?? [])
    expect(items).toHaveLength(32)
    expect(items.some(({ tier }) => tier > 0)).toBe(true)
    for (const line of after.lines) {
      const tierIndex = new Map<number, { right: number; top: number; bottom: number }>()
      for (const item of line.optionalRow?.items ?? []) {
        const bar = line.elements.find((bar) => bar.type === "bar" && bar.measureId === item.target.measureId)
        if (bar?.type !== "bar") throw new Error("Missing bar")
        const beat = bar.beats.find(({ beatId }) => beatId === item.target.beatId)!
        const slot = beat.slots.find(({ slotId }) => slotId === item.target.slotId)!
        const glyphs = item.glyphs.filter(({ part }) => part === "chord")
        const center = item.x + (
          Math.min(...glyphs.map(({ x }) => x)) + Math.max(...glyphs.map(({ x, text }) => x + text.length * 4))
        ) / 2 * item.scaleX
        expect(item.scaleX).toBeGreaterThanOrEqual(0.75)
        expect(item.x).toBeGreaterThanOrEqual(0)
        expect(item.x + item.width * item.scaleX).toBeLessThanOrEqual(config.containerWidth)
        expect(center).toBeGreaterThanOrEqual(bar.x - 1e-7)
        expect(center).toBeLessThanOrEqual(bar.x + bar.width + 1e-7)
        const onset = item.edgeGuide?.anchor ?? center
        expect(onset).toBeGreaterThanOrEqual(Math.max(bar.x, bar.x + beat.x + slot.x) - 1e-7)
        expect(onset).toBeLessThanOrEqual(Math.min(bar.x + bar.width, bar.x + beat.x + slot.x + slot.width) + 1e-7)
        const previous = tierIndex.get(item.tier)
        if (previous) expect(item.x - previous.right).toBeGreaterThan(0)
        tierIndex.set(item.tier, { right: item.x + item.width * item.scaleX,
          top: Math.min(previous?.top ?? Infinity, item.y - item.ascent),
          bottom: Math.max(previous?.bottom ?? -Infinity, item.y + item.descent) })
      }
      for (let tier = 1; tier < tierIndex.size; tier++) {
        expect(tierIndex.get(tier)!.top - tierIndex.get(tier - 1)!.bottom).toBeGreaterThan(0)
      }
      const latest = new Map<string, number>()
      for (const { groupId, tier } of line.optionalRow?.items ?? []) {
        expect(tier).toBeGreaterThanOrEqual(latest.get(groupId) ?? 0)
        latest.set(groupId, tier)
      }
    }
  })

  it.each([360, 390])("keeps each AC2 group fragment on one tier in Compact at %d px", (width) => {
    const chart = aprilShowers(true, true)
    const config = { ...layoutConfig(chart, width), compact: { chordStyle: "compact", lyrics: false } } as const
    const { lines } = computeLayout(chart, config)
    expect(lines.flatMap((line) => line.optionalRow?.items ?? [])).toHaveLength(8)
    for (const line of lines) {
      const groups = new Map<string, Set<number>>()
      for (const { groupId, tier } of line.optionalRow?.items ?? []) {
        const tiers = groups.get(groupId) ?? new Set()
        tiers.add(tier)
        groups.set(groupId, tiers)
      }
      for (const tiers of groups.values()) expect(tiers.size).toBe(1)
    }
  })

  it("reports a label that is wider than the entire system at the scale floor", () => {
    const chart = aprilShowers(false)
    const chord = { root: "C", quality: "dom7", extensions: ["#9".repeat(300)] }
    chart.sections[0].measures[0].beats[0].slots[0].optional = { chord, groupId: "oversized" }
    const rows = computeLayout(chart, layoutConfig(chart, 390)).lines.flatMap((line) => line.optionalRow ?? [])
    expect(rows).toMatchObject([{ height: 0, items: [], unplaced: [`C7${"#9".repeat(300)}`] }])
  })

  it("adds no row height to adjacent systems without optional chords", () => {
    const { chart, primary } = charts(aprilShowers())
    const config = { ...layoutConfig(chart, 390), measuresPerLine: 4 as const }
    const [header, first, second] = computeLayout(chart, config).lines
    const [, plainFirst, plainSecond] = computeLayout(primary, config).lines
    expect(header.optionalRow).toBeUndefined()
    expect(first.optionalRow?.height).toBeGreaterThan(0)
    expect(first.height).toBe(plainFirst.height + first.optionalRow!.height)
    expect(second.optionalRow).toBeUndefined()
    expect(second.height).toBe(plainSecond.height)
    expect(second.y).toBe(plainSecond.y + first.optionalRow!.height)
  })

  it("numbers alternatives against the chart tonic rather than the bar's effective key", () => {
    const { chart } = charts()
    chart.meta.notationDisplay = "nashville"
    const { lines } = computeLayout(chart, layoutConfig(chart, 390))
    const options = lines.flatMap((line) => line.optionalRow?.items ?? [])
    expect(options.filter((item) => item.groupId === "april-pair").map((item) => item.text)).toEqual(["7°", "3ø7"])
  })
})
