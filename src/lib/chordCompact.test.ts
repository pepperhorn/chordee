import { describe, expect, it } from "vitest"
import { formatChordCompact, type CompactChordFonts } from "./chordCompact"
import { formatChord } from "./utils"

const fonts: CompactChordFonts = {
  family: "Script",
  text: "MusicText",
  size: 30,
  measure: (text) => ({ advance: text.length * 8, left: 1, right: text.length * 8 - 1, ascent: 12, descent: 2 }),
  runWidth: (items) => items.reduce((total, item) => total + item.text.length * 8 + item.extraWidth, 0),
}

describe("Compact chord symbols", () => {
  it.each([
    ["C", "dom7", 2.16],
    ["F", "6", 2.16],
    ["B♭", "9", 2.16],
    ["G", "13", 2.16],
    ["Ab", "6", 2.16],
    ["C", "min7", 1.2],
    ["E", "dim7", 1.2],
    ["A", "maj7", 1.2],
    ["B", "hdim7", 1.2],
  ])("leaves the expected ink gap after root %s for quality %s", (root, quality, expectedGap) => {
    const shape = formatChordCompact({ root, quality }, "compact", fonts)
    const [letter, suffix] = shape.segments
    const letterRight = letter.x + fonts.measure(letter.text, letter.font).right
    const suffixLeft = suffix.x + fonts.measure(suffix.text, suffix.font).left
    expect(suffixLeft - letterRight).toBeCloseTo(expectedGap)
  })

  it.each([
    ["F", "min7", "Fm7"],
    ["E", "dim7", "E°7"],
    ["Ab", "maj7", "AbΔ7"],
    ["A", "hdim7", "Aø7"],
  ])("uses Compact quality symbols and digit gaps for %s %s", (root, quality, compact) => {
    const chord = { root, quality }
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
    expect(shape.segments.slice(-2)).toMatchObject([{ text: "/", role: "slash", y: 0 }, { text: "C", role: "bass" }])
    expect(shape.segments.at(-1)!.y).toBeGreaterThan(0)
    expect(formatChordCompact({ root: "C", quality: "maj7", bass: "Bb", bassOnly: true }, "compact", fonts).text).toBe("/Bb")
  })
})

describe("Stock chord symbols in Compact view", () => {
  it.each([
    { root: "Bb", quality: "maj7" },
    { root: "A", quality: "hdim7" },
    { root: "F", quality: "min7" },
    { root: "E", quality: "dim7" },
    { root: "D", quality: "dom7", bass: "F#" },
    { root: "F#", quality: "dom7", extensions: ["b9"] },
  ])("keeps Stock spelling and scales the suffix for $root $quality", (chord) => {
    const { text, segments } = formatChordCompact(chord, "stock", fonts)
    expect(text).toBe(formatChord(chord))
    expect(segments.map((piece) => piece.text).join("")).toBe(text)
    const [root, suffix] = segments
    expect(root).toMatchObject({ text: chord.root[0], role: "root" })
    for (const piece of segments.filter(({ role }) => role === "root" || role === "suffix")) {
      expect(piece.font).toBe(`${piece.role === "suffix" ? 18 : 30}px Script, serif`)
      expect(piece.y).toBeCloseTo(chord.bass ? -5.4 : 0)
    }
    const bass = segments.filter(({ role }) => role === "bass").map(({ text }) => text)
    expect(bass).toEqual(chord.bass ? [chord.bass] : [])
    expect(segments.filter(({ font }) => font === root.font).map(({ text }) => text)).toEqual([chord.root[0]])
    const gap = suffix.x + fonts.measure(suffix.text, suffix.font).left - root.x - fonts.measure(root.text, root.font).right
    expect(gap).toBeCloseTo(chord.root === "D" ? 2.16 : 1.2)
  })

  it.each(["N.C.", "1m7"])("keeps string-only %s at root size", (text) => {
    for (const style of ["stock", "compact"] as const) {
      expect(formatChordCompact(text, style, fonts)).toMatchObject({ text, segments: [{ text, font: "30px Script, serif" }] })
    }
  })
})

describe("Compact accidentals", () => {
  it.each([["B♭", "6"], ["E♭", "dom7"]])("clears digit suffix ink below the accidental in %s %s", (root, quality) => {
    const { segments } = formatChordCompact({ root, quality }, "compact", fonts)
    const suffix = segments.find(({ role }) => role === "suffix")!
    const accidental = segments.find(({ role }) => role === "accidental")!
    const suffixTop = suffix.y - fonts.measure(suffix.text, suffix.font).ascent
    const accidentalBottom = accidental.y + fonts.measure(accidental.text, accidental.font).descent
    expect(suffixTop - accidentalBottom).toBeGreaterThanOrEqual(2)
  })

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
      else if ("bassOnly" in source || !("bass" in source)) expect(bottom).toBe(0)
      else expect(bottom).toBeCloseTo(part.role === "bass" ? 5.4 : -5.4)
      expect(part.font).toBe(part.role === "suffix" ? "18px MusicText"
        : part.role === "bass" && !("bassOnly" in source) ? "20.4px MusicText" : "30px MusicText")
    }
    expect(compact.segments.map(({ text }) => text).join("")).not.toMatch(/[#b♮]/)
    const inline = compact.segments.filter(({ role }) => role !== "accidental" && role !== "slash")
    for (const [index, segment] of inline.entries()) {
      const previous = inline[index - 1]
      if (!previous || !/[\uED60-\uED62]/.test(segment.text + previous.text)) continue
      const gap = (segment.x + fonts.measure(segment.text, segment.font).left)
        - (previous.x + fonts.measure(previous.text, previous.font).right)
      expect(gap).toBeGreaterThanOrEqual(2)
    }
    expect(formatChordCompact(chord, "stock", fonts).segments.map(({ text }) => text).join("")).toBe(stock)
  })
})
