import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { computeSizedCompactLayout } from "./useCompactLayout"
import { measurementCache } from "../../lib/layout/cache"
import { layoutConfig } from "../../lib/layout/parity/fixtures"
import { SAMPLE_CHART } from "../../lib/sampleChart"
import { createMeasure, createSection } from "../../lib/utils"
import type { LayoutResult } from "../../lib/layout/types"

beforeEach(() => {
  const width = (text: string, font: string) => text.length * parseFloat(font) * 0.75
  vi.spyOn(measurementCache, "measureText").mockImplementation((text) => text.length * 6)
  vi.spyOn(measurementCache, "measureInk").mockImplementation((text, font) => {
    const advance = width(text, font)
    return { advance, left: 0, right: advance, ascent: advance / 2, descent: 0 }
  })
  vi.spyOn(measurementCache, "measureRich").mockImplementation((items) =>
    items.reduce((sum, item) => sum + (item.text ? width(item.text, item.font) : 0) + (item.extraWidth ?? 0), 0))
})
afterEach(() => vi.restoreAllMocks())

function rootSize(layout: LayoutResult) {
  const chord = layout.lines.flatMap((line) => line.elements).flatMap((bar) =>
    bar.type === "bar" ? bar.beats.flatMap(({ slots }) => slots.flatMap(({ chord }) => chord?.compact ?? [])) : [],
  )[0]
  return parseFloat(chord.segments.find(({ role }) => role === "root")!.font)
}

function rows(layout: LayoutResult) {
  return layout.lines.flatMap(({ elements }) => elements[0]?.type === "bar" ? [elements.length] : [])
}

function compute(width: number, sectionLengths = [8]) {
  const source = SAMPLE_CHART.sections[0]
  const chart = {
    ...SAMPLE_CHART,
    sections: sectionLengths.map((length) => ({
      ...createSection(source.name),
      measures: Array.from({ length }, (_, index) => {
        const measure = createMeasure()
        const sample = source.measures[index % source.measures.length]
        for (const [i, beat] of measure.beats.entries()) beat.slots[0].chord = sample.beats[i].slots[0].chord
        return measure
      }),
    })),
  }
  return computeSizedCompactLayout(chart, {
    ...layoutConfig(chart, width), compact: { chordStyle: "compact", lyrics: false, chordSize: 30 },
  }, "auto")
}

describe("Compact Auto size", () => {
  it("uses the cap when every line already fits four bars", () => {
    expect(rootSize(compute(800))).toBe(30)
    expect(rows(compute(800))).toEqual([4, 4])
  })

  it("uses the floor and balanced rows when four bars cannot fit", () => {
    const layout = compute(130)
    expect(rootSize(layout)).toBe(18)
    expect(rows(layout)).not.toEqual([4, 4])
  })

  it("fits a short section on one line at the largest measured size", () => {
    const layout = compute(290, [3])
    expect(rows(layout)).toEqual([3])
    expect(rootSize(layout)).toBeGreaterThan(18)
    expect(rootSize(layout)).toBeLessThan(30)
  })

  it.each([800, 470])("keeps the largest fitting size with 16, 6 and 10 bars at %d px", (width) => {
    const longSection = compute(width, [16])
    const mixed = compute(width, [16, 6, 10])
    const size = rootSize(longSection)
    expect(size).toBeGreaterThan(18)
    if (width === 800) expect(size).toBe(30)
    else expect(size).toBeLessThan(30)
    expect(rows(mixed)).toEqual([4, 4, 4, 4, 3, 3, 4, 3, 3])
    expect(rootSize(mixed)).toBe(size)
  })
})
