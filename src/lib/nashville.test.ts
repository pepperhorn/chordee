import { describe, expect, it } from "vitest"
import { parseChord } from "./chordParser"
import {
  chordToNashville,
  formatNashville,
  nashvilleToChord,
} from "./nashville"
import { ChordSchema, NashvilleChordSchema } from "./schema"
import { formatChord } from "./utils"

describe("Nashville extensions", () => {
  it("survive parsing, schema validation, and formatting", () => {
    const parsed = parseChord("4m7b9#11", true)

    expect(parsed).toEqual({
      valid: true,
      nashvilleChord: {
        degree: "4",
        quality: "min7",
        extensions: ["b9", "#11"],
      },
    })
    const nashville = NashvilleChordSchema.parse(parsed.nashvilleChord)
    expect(formatNashville(nashville)).toBe("4m7b9#11")
  })

  it("round trips extensions through standard chord conversion", () => {
    const chord = {
      root: "F#",
      quality: "dom7",
      extensions: ["b9", "#11"],
    }

    const nashville = chordToNashville(chord, "E")
    expect(nashville).toEqual({
      degree: "2",
      quality: "dom7",
      extensions: ["b9", "#11"],
    })
    expect(nashvilleToChord(nashville, "E")).toEqual(chord)
  })
})

describe("suspended spellings", () => {
  it.each([
    ["7sus", "7sus", "7sus"],
    ["9sus", "9sus", "9sus"],
    ["sus9", "sus9", "sus4add9"],
    ["sus4add9", "sus9", "sus4add9"],
    ["sus2", "sus2", "sus2"],
    ["sus4", "sus4", "sus4"],
  ])("round trips %s as %s through both notation systems", (input, quality, display) => {
    const chord = ChordSchema.parse(parseChord(`G${input}#11`).chord)
    expect(chord).toEqual({ root: "G", quality, extensions: ["#11"] })
    expect(formatChord(chord)).toBe(`G${display}#11`)
    expect(parseChord(formatChord(chord)).chord).toEqual(chord)

    const numeric = NashvilleChordSchema.parse(parseChord(`5${input}#11`, true).nashvilleChord)
    expect(numeric).toEqual(chordToNashville(chord, "C"))
    expect(formatNashville(numeric)).toBe(`5${display}#11`)
    expect(parseChord(formatNashville(numeric), true).nashvilleChord).toEqual(numeric)
    expect(nashvilleToChord(numeric, "C")).toEqual(chord)
  })

  it("parses a slash bass on a dominant suspended chord", () => {
    const chord = ChordSchema.parse(parseChord("Bb9sus/F").chord)
    expect(chord).toEqual({ root: "Bb", quality: "9sus", bass: "F" })
    expect(formatChord(chord)).toBe("Bb9sus/F")
  })
})

describe("upper extension spellings", () => {
  it.each([
    ["m11", "min11"], ["m13", "min13"],
    ["maj11", "maj11"], ["maj13", "maj13"],
    ["11sus", "11sus"], ["13sus", "13sus"],
  ])("round trips %s through Chords and Nashville", (suffix, quality) => {
    const text = `Ab${suffix}#9/Eb`
    const chord = ChordSchema.parse(parseChord(text).chord)
    expect(chord).toEqual({ root: "Ab", quality, extensions: ["#9"], bass: "Eb" })
    expect(formatChord(chord)).toBe(text)

    const nashville = NashvilleChordSchema.parse(parseChord(`b6${suffix}#9`, true).nashvilleChord)
    expect(nashville).toEqual(chordToNashville(chord, "C"))
    expect(formatNashville(nashville)).toBe(`b6${suffix}#9`)
    expect(nashvilleToChord(nashville, "C")).toEqual({ root: "Ab", quality, extensions: ["#9"] })
  })

  it("formats legacy augmentation without changing stored chords or reading a sharp root as an alteration", () => {
    const legacy = { root: "D", quality: "maj", extensions: ["#5"], bass: "G" }
    expect(formatChord(legacy)).toBe("Daug/G")
    expect(formatNashville(chordToNashville(legacy, "C"))).toBe("2+")
    expect(legacy).toEqual({ root: "D", quality: "maj", extensions: ["#5"], bass: "G" })
    expect(formatChord({ ...legacy, extensions: ["#5", "no3"] })).toBe("D#5no3/G")
    for (const [symbol, quality] of [["D#", "maj"], ["D#aug", "aug"]]) {
      const chord = ChordSchema.parse(parseChord(symbol).chord)
      expect(chord).toEqual({ root: "D#", quality })
      expect(formatChord(chord)).toBe(symbol)
    }
  })
})
