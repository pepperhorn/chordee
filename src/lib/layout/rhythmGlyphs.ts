import { SMUFL_FONTS, smuflChar, type SmuflFontName, type SmuflGlyphName } from "../glyphs/registry"

export function longSlashGlyph(division: string) {
  if (division === "whole") return "noteheadSlashWhiteWhole"
  if (division === "half") return "noteheadSlashWhiteHalf"
}

export function rhythmGlyph(font: SmuflFontName, name: SmuflGlyphName, size: number) {
  const box = SMUFL_FONTS[font].glyphBBoxes[name]!
  const [left, bottom] = box.bBoxSW
  const [right, top] = box.bBoxNE
  const scale = size / 4
  return {
    char: smuflChar(name),
    width: (right - left) * scale,
    height: (top - bottom) * scale,
    offsetX: -(left + right) / 2 * scale,
    offsetY: (bottom + top) / 2 * scale,
  }
}

export const LONG_SLASH_SIZE = 24
export const PLAIN_SLASH_WIDTH = 8

export function beamLevels(division: string): number {
  switch (division) {
    case "eighth":
    case "eighthTriplet": return 1
    case "sixteenth":
    case "sixteenthTriplet": return 2
    case "thirtySecond": return 3
    default: return 0
  }
}

export function beamFlag(levels: number, isUp: boolean) {
  return String.fromCodePoint(0xE240 + 2 * (levels - 1) + (isUp ? 0 : 1))
}
