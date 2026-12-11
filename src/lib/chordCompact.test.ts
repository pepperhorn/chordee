import { describe, expect, it } from "vitest"
import { formatChordCompact, type CompactChordFonts } from "./chordCompact"

const fonts: CompactChordFonts = {
  family: "Script",
  text: "MusicText",
  size: 30,
  measure: (text) => ({ advance: text.length * 8, left: 1, right: text.length * 8 - 1, ascent: 12, descent: 2 }),
  runWidth: (items) => items.reduce((total, item) => total + item.text.length * 8 + item.extraWidth, 0),
}

describe("Compact chord symbols", () => {
  it.each([
    ["F", "min7", "Fm7", "Fm7"],
    ["E", "dim7", "Edim7", "E°7"],
    ["Ab", "maj7", "Abmaj7", "AbΔ7"],
    ["A", "hdim7", "Am7b5", "Aø7"],
  ])("preserves Stock spelling for %s and segments Compact", (root, quality, stock, compact) => {
    const chord = { root, quality }
    expect(formatChordCompact(chord, "stock", fonts)).toMatchObject({ text: stock, segments: [{ text: stock, font: "30px Script, serif" }] })
    const shape = formatChordCompact(chord, "compact", fonts)
    expect(shape.text).toBe(compact)
    const suffix = shape.segments.filter(({ role }) => role === "suffix")
    expect(suffix[1].x + 1 - suffix[0].x - fonts.measure(suffix[0].text, suffix[0].font).right).toBeCloseTo(2.16)
  })

  it("stacks a sharp above ink and retains bass and extensions", () => {
    const shape = formatChordCompact({ root: "F#", quality: "hdim7", extensions: ["b13"], bass: "C" }, "compact", fonts)
    expect(shape.text).toBe("F#ø7(b13)/C")
    const accidental = shape.segments.find(({ role }) => role === "accidental")!
    expect(accidental.font).toContain("MusicText")
    expect(accidental.y + 2).toBeLessThanOrEqual(-14)
    expect(shape.segments.at(-1)).toMatchObject({ text: "/C", role: "bass" })
    expect(formatChordCompact({ root: "C", quality: "maj7", bass: "Bb", bassOnly: true }, "compact", fonts).text).toBe("/Bb")
  })
})
