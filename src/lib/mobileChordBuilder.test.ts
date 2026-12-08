import { describe, expect, it } from "vitest"
import { isBuilderQuality, mobileChordBuilder } from "./mobileChordBuilder"

function key(quality: string | undefined, label: string) {
  const result = mobileChordBuilder(quality).keys.find(({ key }) => key === label)
  if (!result) throw new Error(`Unknown builder key: ${label}`)
  return result
}

describe("mobile chord builder", () => {
  it.each([
    [undefined, "7", "dom7"],
    ["maj", "7", "dom7"],
    ["dom7", "9", "9"],
    ["dom7", "maj", "maj7"],
    ["maj7", "maj", "dom7"],
    ["maj7", "9", "maj9"],
    ["maj9", "maj", "9"],
    ["maj9", "9", "maj7"],
    ["maj7", "7", "maj"],
    ["maj9", "7", "maj"],
    ["dom7", "min", "min7"],
    ["min7", "9", "min9"],
    ["min9", "9", "min7"],
    ["min9", "7", "min"],
    ["min9", "min", "9"],
    ["dim", "7", "dim7"],
    ["dim7", "7", "dim"],
    ["dim", "dim", "dim"],
    [undefined, "sus", "sus4"],
    ["sus4", "9", "sus9"],
    ["sus9", "9", "sus4"],
    ["sus9", "sus", "sus9"],
  ])("maps %s plus %s to %s", (quality, label, next) => {
    expect(key(quality, label).next).toBe(next)
  })

  it.each([
    ["sus4", "7", "sus 7 unavailable"],
    ["sus9", "7", "sus 7 unavailable"],
    ["dim7", "9", "dim 9 unavailable"],
    ["dom7", "sus", "sus 7 unavailable"],
    ["maj9", "dim", "dim 9 unavailable"],
    ["hdim7", "7", "Choose a builder family first"],
  ])("reports why %s plus %s is unavailable", (quality, label, reason) => {
    expect(key(quality, label)).toMatchObject({ next: null, reason })
  })

  it.each([
    [undefined, []], ["maj", ["maj"]], ["9", ["7", "9"]], ["maj9", ["maj", "7", "9"]],
    ["min7", ["min", "7"]], ["dim7", ["dim", "7"]], ["sus9", ["sus", "9"]],
    ["aug", []], ["hdim7", []],
  ])("derives the pressed buttons from %s", (quality, expected) => {
    expect(mobileChordBuilder(quality).keys.filter(({ pressed }) => pressed).map(({ key }) => key)).toEqual(expected)
  })

  it("keeps alternate shapes separate from the builder", () => {
    expect(["add9", "hdim7", "sus2", "6", "aug"].every((quality) => !isBuilderQuality(quality))).toBe(true)
  })
})
