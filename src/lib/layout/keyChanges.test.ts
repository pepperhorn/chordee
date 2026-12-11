import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { measurementCache } from "./cache"
import { computeLayout } from "./engine"
import { layoutConfig } from "./parity/fixtures"
import { keyChangeFixture } from "./parity/keyChangeFixture"
import type { LayoutConfig } from "./types"

vi.mock("./printWidths", async (original) => ({
  ...await original<typeof import("./printWidths")>(),
  printTextMeasurer: () => (text: string) => text.length * 6,
}))

beforeEach(() => {
  vi.spyOn(measurementCache, "measureText").mockImplementation((text) => text.length * 6)
  vi.spyOn(measurementCache, "measureRich").mockImplementation((items) =>
    items.reduce((sum, item) => sum + (item.text?.length ?? 0) * 7, 0))
  vi.spyOn(measurementCache, "measureInk").mockImplementation((text) => ({
    advance: text.length * 7, left: 0, right: text.length * 7, ascent: 11, descent: 2,
  }))
})
afterEach(() => vi.restoreAllMocks())

const rows = (chart: ReturnType<typeof keyChangeFixture>, config: LayoutConfig) =>
  computeLayout(chart, config).lines.map(({ elements }) => elements.filter((el) => el.type === "bar")).filter((bars) => bars.length)

describe("key signature layout", () => {
  it("reserves the screen meter width after the effective A-flat opening signature", () => {
    const chart = keyChangeFixture()
    const config = { ...layoutConfig(chart, 1280), clefDisplay: "eachLine" as const }
    const opening = rows(chart, config).find(([bar]) => bar.measureId === "key-study-13")?.[0]
    expect(opening).toMatchObject({
      keyName: "Ab",
      timeSignature: { beats: 3, beatUnit: 4 },
      openingSignature: { x: expect.any(Number), timeX: expect.any(Number) },
    })
    expect(opening!.openingSignature!.timeX! - opening!.openingSignature!.x).toBeCloseTo(32 + 4 * 11.2 + 8 + 7)
  })

  it.each(["screen", "print", "compact"])("draws opening key changes once before the barline in %s", (mode) => {
    const chart = keyChangeFixture()
    const config: LayoutConfig = {
      ...layoutConfig(chart, mode === "compact" ? 360 : 1280, mode === "print"),
      clefDisplay: "eachLine",
      measuresPerLine: 1,
      compact: mode === "compact" ? { chordStyle: "compact", lyrics: false } : undefined,
    }
    for (const [id, previousKey] of [["key-study-9", "Eb"], ["key-study-17", "Ab"]]) {
      const opening = rows(chart, config).find(([bar]) => bar.measureId === id)?.[0]
      expect(opening).toMatchObject({ openingSignature: { previousKey, x: expect.any(Number) } })
      expect(opening!.openingSignature!.x).toBeLessThan(0)
      expect(opening!.keyChange).toBeUndefined()
    }
  })

  it.each([false, true])("uses the current key at section openings in full or print (%s)", (print) => {
    const chart = keyChangeFixture()
    delete chart.sections[0].measures[8].keySignature
    chart.sections[0].measures[9].keySignature = "Ab"
    const lines = rows(chart, { ...layoutConfig(chart, 860, print), clefDisplay: "section" })
    expect(lines.find(([bar]) => bar.measureId === "key-study-13")?.[0]).toMatchObject({ showClef: true, keyName: "Ab" })
    expect(lines.find(([bar]) => bar.measureId === "key-study-21")?.[0]).toMatchObject({ showClef: true, keyName: "C" })
    const change = lines.flat().find(({ measureId }) => measureId === "key-study-10")!
    expect(change.keyChange?.x).toBeGreaterThan(0)
    expect(change.inlineTimeX).toBeGreaterThan(change.keyChange!.x)
    expect(change.beats[0].x).toBeGreaterThan(change.inlineTimeX!)
  })

  it("sizes changes from the active metrics without changing the original opening width", () => {
    const chart = keyChangeFixture()
    const config = layoutConfig(chart, 1200, true)
    const render = (accidentalAdvance: number) => rows(chart, {
      ...config, signatureMetrics: { clefSize: 36, accidentalAdvance, barlineScale: 1, timeFont: "700 28px PetalumaScript" },
    }).flat()
    const normal = render(10)
    const large = render(21)
    expect(large[0].printClefKeySigWidth).toBe(config.spacing.clefKeySigWidth)
    expect(large[8].x - normal[8].x).toBeCloseTo(4 * 11)
  })

  it.each([false, true])("hides the same keys and removes all width when signatures are disabled (compact %s)", (compact) => {
    const chart = keyChangeFixture()
    chart.sections[0].measures[7].keySignature = "Eb"
    const config: LayoutConfig = { ...layoutConfig(chart, 390), compact: compact ? { chordStyle: "compact", lyrics: false } : undefined }
    expect(rows(chart, config).flat().filter((bar) => bar.keyChange || bar.openingSignature?.previousKey).map((bar) => bar.measureId))
      .toEqual(["key-study-9", "key-study-17"])
    chart.meta.showKeySignature = false
    const hidden = rows(chart, config)
    for (const section of chart.sections) for (const bar of section.measures) delete bar.keySignature
    expect(hidden).toEqual(rows(chart, config))
  })
})
