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

describe("Compact accidentals", () => {
  it.each([
    [{ root: "Bb", quality: "dom7", extensions: ["#9", "b13"] }, ["\uED60", "\uED62", "\uED60"], "Bb7#9b13"],
    [{ root: "F#", quality: "min7", bass: "C#" }, ["\uED62", "\uED62"], "F#m7/C#"],
    [{ root: "Eb", quality: "maj7", bass: "Bb" }, ["\uED60", "\uED60"], "Ebmaj7/Bb"],
    [{ root: "C", quality: "dom7", extensions: ["b5"] }, ["\uED60"], "C7b5"],
    [{ root: "C", quality: "maj", bass: "Bb", bassOnly: true }, ["\uED60"], "/Bb"],
    [{ root: "C♮", quality: "dom7", extensions: ["♮9"], bass: "G♮" }, ["\uED61", "\uED61", "\uED61"], "C♮7♮9/G♮"],
  ] as const)("uses SMuFL for every accidental in %j", (source, glyphs, stock) => {
    const chord = { ...source, extensions: "extensions" in source ? [...source.extensions] : undefined }
    const compact = formatChordCompact(chord, "compact", fonts)
    const rendered = compact.segments.filter(({ text }) => /[\uED60-\uED62]/.test(text))
    expect(rendered.map(({ text }) => text).sort()).toEqual([...glyphs].sort())
    expect(rendered.every(({ font }) => font.includes("MusicText"))).toBe(true)
    for (const part of rendered) {
      const bottom = part.y + fonts.measure(part.text, part.font).descent
      if (part.role === "accidental") expect(bottom).toBeLessThan(0)
      else expect(bottom).toBe(0)
      expect(part.font).toBe(part.role === "suffix" ? "18px MusicText" : "30px MusicText")
    }
    expect(compact.segments.map(({ text }) => text).join("")).not.toMatch(/[#b♮]/)
    const inline = compact.segments.filter(({ role }) => role !== "accidental")
    for (const [index, segment] of inline.entries()) {
      const previous = inline[index - 1]
      if (!previous || !/[\uED60-\uED62]/.test(segment.text + previous.text)) continue
      const gap = (segment.x + fonts.measure(segment.text, segment.font).left)
        - (previous.x + fonts.measure(previous.text, previous.font).right)
      expect(gap).toBeGreaterThanOrEqual(2)
    }
    expect(formatChordCompact(chord, "stock", fonts).segments.map(({ text }) => text)).toEqual([stock])
  })
})
