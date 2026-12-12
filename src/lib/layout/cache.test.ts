import { clearCache, measureNaturalWidth, prepareWithSegments } from "@chenglou/pretext"
import { measureRichInlineStats, prepareRichInline, type RichInlineItem } from "@chenglou/pretext/rich-inline"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { MeasurementCache } from "./cache"

const context = {
  font: "10px sans-serif",
  measureText(text: string) {
    const size = Number(this.font.match(/([\d.]+)px/)?.[1])
    return { width: [...text].length * size / 2 }
  },
}

beforeEach(() => {
  clearCache()
  vi.stubGlobal("OffscreenCanvas", class {
    getContext() { return context }
  })
})
afterEach(() => {
  clearCache()
  vi.unstubAllGlobals()
})

describe("Pretext measurement", () => {
  it("measures two atomic font runs without wrapping", () => {
    const items: RichInlineItem[] = [
      { text: "Bb", font: "18px PetalumaScript", break: "never" },
      { text: "maj7", font: "12px PetalumaText", break: "never" },
    ]
    const expected = items.reduce((sum, { text, font }) => sum + measureNaturalWidth(prepareWithSegments(text, font)), 0)
    const prepared = prepareRichInline(items)
    expect(measureRichInlineStats(prepared, Infinity).lineCount).toBe(1)
    const cache = new MeasurementCache()
    expect(Math.abs(cache.measureRich(items) - expected)).toBeLessThanOrEqual(0.5)
    expect(expected).toBe(42)
  })

  it.each([" love", "love ", "la  la", "   "])("preserves Canvas spacing for %j", (text) => {
    const cache = new MeasurementCache()
    const font = "22px PetalumaScript"
    const expected = text.length * 11
    expect(cache.measureText(text, font)).toBe(expected)
    expect(cache.measureRich([{ text, font }])).toBe(expected)
  })

  it("clears both cached advances and cached rich widths", () => {
    const cache = new MeasurementCache()
    const items: RichInlineItem[] = [{ text: "C7", font: "18px PetalumaScript", break: "never" }]
    const [{ text, font }] = items
    cache.measureText(text, font)
    cache.measureRich(items)
    expect(cache.size).toBe(2)
    cache.clear()
    expect(cache.size).toBe(0)
  })

  it("wraps prepared lyrics at word boundaries and keeps pre-wrap spacing", () => {
    const cache = new MeasurementCache()
    const font = "10px sans-serif"
    expect(cache.wrapLyric("la  la love", font, 32, 16)).toEqual(["la  la ", "love"])
    expect(cache.wrapLyric("la  la love", font, 60, 16)).toEqual(["la  la love"])
    expect(cache.size).toBe(1)
    cache.clear()
    expect(cache.size).toBe(0)
  })
})
