import { afterEach, expect, it, vi } from "vitest"
import { SAMPLE_CHART } from "../sampleChart"
import { createBeat, createEmptyChart } from "../utils"
import { measurementCache } from "./cache"
import { getMeasureBarlineWidths } from "./constants"
import { computeLayout } from "./engine"
import { layoutConfig } from "./parity/fixtures"

afterEach(() => vi.restoreAllMocks())

function stubInk(widthOf: (text: string) => number) {
  vi.spyOn(measurementCache, "measureInk").mockImplementation((text) => {
    const width = widthOf(text)
    return { advance: width, left: 0, right: width, ascent: 10, descent: 3 }
  })
  vi.spyOn(measurementCache, "wrapLyric").mockImplementation((text) => text.split(" "))
}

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
  stubInk((text) => text.length * 10)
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

function oversizedBar(width: number, optional = false) {
  const chart = createEmptyChart()
  chart.meta.showClef = false
  chart.meta.showKeySignature = false
  const section = chart.sections[0]
  section.showTimeSignature = "never"
  const measure = section.measures[0]
  measure.beats[0] = createBeat("eighth")
  for (const slot of measure.beats[0].slots) slot.chord = { root: "C", quality: "maj7" }
  if (optional) measure.beats[0].slots[0].optional = { chord: { root: "D", quality: "min7" }, groupId: "first" }
  measure.beats[1].lyrics = "long words wrap"
  vi.spyOn(measurementCache, "measureRich").mockReturnValue(110)
  vi.spyOn(measurementCache, "measureText").mockReturnValue(145)
  stubInk((text) => text === "Cmaj7" ? 110 : text.length * 7)

  const config = layoutConfig(chart, width)
  const { start, end } = getMeasureBarlineWidths(measure)
  const edges = start + end + 2 * config.spacing.barPaddingX
  const lyricAndEmpty = 5 * 7 + 8 + 24
  const available = width - 2 * config.spacing.chartPaddingX
  const floorWidth = 2 * (110 * 0.75 + config.spacing.beatPaddingX) + lyricAndEmpty + edges
  const layout = computeLayout(chart, config)
  const systems = layout.lines.filter(({ elements }) => elements[0].type === "bar")
  const [line, next] = systems
  const bar = line.elements[0]
  if (bar.type !== "bar") throw new Error("Expected a bar")
  const [entry] = layout.positionMap.entries
  return { config, available, floorWidth, bar, line, next, entry }
}

it.each([240, 100])("scales the 0.75× grid and its hit targets as one system at %ipx", (width) => {
  const { config, available, floorWidth, bar, line, next, entry } = oversizedBar(width)
  const scale = available / floorWidth
  const scaleOrigin = config.spacing.chartPaddingX
  expect(bar.width).toBeCloseTo(floorWidth)
  expect(bar.beats[0].chordScaleX).toBe(0.75)
  expect(line.transform).toEqual({ scale, originX: scaleOrigin })
  expect(entry.systemScale).toBe(scale)
  expect(entry.rect.x).toBeCloseTo(scaleOrigin + (bar.x + bar.beats[0].x - scaleOrigin) * scale)
  expect(entry.rect.width).toBeCloseTo(bar.beats[0].slots[0].width * scale)
  expect(entry.rect.height).toBe(line.height)
  const { staveHeight, lineHeight, lyricLineHeight, barGap } = config.spacing
  expect(line.height).toBeCloseTo((staveHeight + lineHeight + 3 * lyricLineHeight + 8) * scale)
  expect(next.y).toBeCloseTo(line.y + line.height + barGap * 2)
})

it("prefers condensing chord ink to scaling the system when the floor fits", () => {
  const { bar, line, available, entry } = oversizedBar(300)
  expect(bar.width).toBeCloseTo(available)
  expect(bar.beats[0].chordScaleX).toBeGreaterThan(0.75)
  expect(bar.beats[0].chordScaleX).toBeLessThan(1)
  expect(bar.beats[1].lyric?.wrap?.lines).toEqual(["long", "words", "wrap"])
  expect(line.transform).toBeUndefined()
  expect(entry.systemScale).toBeUndefined()
})

it("wraps the lyric at full size if the uncondensed chords fit after wrapping", () => {
  const { bar, line } = oversizedBar(355)
  expect(bar.beats[0].chordScaleX).toBeUndefined()
  expect(line.transform).toBeUndefined()
  expect(bar.beats[1].lyric?.wrap?.lines).toEqual(["long", "words", "wrap"])
})

it("counts an optional row in scaled height and hit positions", () => {
  const before = oversizedBar(240)
  const after = oversizedBar(240, true)
  const row = after.line.optionalRow
  expect(row?.items).toHaveLength(1)
  const extra = (row?.height ?? 0) * (after.line.transform?.scale ?? 1)
  expect(extra).toBeGreaterThan(0)
  expect(after.line.height).toBeCloseTo(before.line.height + extra)
  expect(after.entry.rect.y).toBeCloseTo(before.entry.rect.y + extra)
  expect(after.next.y).toBeCloseTo(before.next.y + extra)
})
