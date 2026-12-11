import { getQualitySymbol, formatChord, isLegacyAugmentedTriad } from "./utils"
import type { Chord } from "./schema"

export type CompactChordStyle = "compact" | "stock"
type Role = "root" | "accidental" | "suffix" | "bass"

export interface CompactSegment {
  text: string
  font: string
  x: number
  y: number
  role: Role
}

export interface ChordInk {
  advance: number
  left: number
  right: number
  ascent: number
  descent: number
}

export interface CompactChordShape {
  text: string
  segments: CompactSegment[]
  width: number
  ascent: number
  descent: number
}

export interface CompactChordFonts {
  family: string
  text: string
  size: number
  measure: (text: string, font: string) => ChordInk
  runWidth: (items: { text: string; font: string; extraWidth: number; break: "never" }[]) => number
}

const jazz = { "°": "\uE870", "ø": "\uE871", "Δ": "\uE873" }
const accidentals = { b: "\uE260", "#": "\uE262" }
const jazzQualities: Record<string, string> = { dim: "°", dim7: "°7", hdim7: "ø7", maj7: "Δ7" }

export function formatChordCompact(chord: Chord | string, style: CompactChordStyle, fonts: CompactChordFonts): CompactChordShape {
  const { size, family, text: textFamily, measure } = fonts
  const rootFont = `${size}px ${family}, serif`
  const stock = typeof chord === "string" ? chord : formatChord(chord)
  const root = typeof chord === "string" ? null : /^([A-G])([b#])?$/.exec(chord.root)
  const natural = (text: string, font: string, role: Role) => ({ text, font, role, ...measure(text, font), x: 0, y: 0 })
  const pieces = []
  let label = stock
  if (typeof chord === "string" || style === "stock" || !root || chord.bassOnly) {
    pieces.push(natural(stock, rootFont, "root"))
  } else {
    const suffixSize = size * 0.6
    const suffixFont = `${suffixSize}px ${family}, serif`
    const jazzFont = `${suffixSize}px ${textFamily}`
    const quality = isLegacyAugmentedTriad(chord.quality, chord.extensions) ? "aug"
      : jazzQualities[chord.quality] ?? getQualitySymbol(chord.quality)
    const extensions = !isLegacyAugmentedTriad(chord.quality, chord.extensions) && chord.extensions?.length
      ? `(${chord.extensions.join("")})` : ""
    const suffix = quality + extensions
    const rootPiece = natural(root[1], rootFont, "root")
    pieces.push(rootPiece)
    let edge = rootPiece.right
    let previous = ""
    let suffixAscent = 0
    const suffixX = edge + size * 0.04
    for (const token of suffix.match(/[°øΔ]|\d+|[^°øΔ\d]+/g) ?? []) {
      const glyph = jazz[token as keyof typeof jazz]
      const part = natural(glyph ?? token, glyph ? jazzFont : suffixFont, "suffix")
      const gap = previous && /\d$/.test(previous) !== /^\d/.test(token) ? suffixSize * 0.12 : 0
      part.x = (previous ? edge + gap : suffixX) - part.left
      edge = part.x + part.right
      suffixAscent = Math.max(suffixAscent, part.ascent)
      pieces.push(part)
      previous = token
    }
    if (root[2]) {
      const acc = natural(accidentals[root[2] as keyof typeof accidentals], `${suffixSize}px ${textFamily}`, "accidental")
      acc.x = suffixX - acc.left
      acc.y = -Math.max(rootPiece.ascent * 0.35, suffixAscent + 2.25 + acc.descent)
      edge = Math.max(edge, acc.x + acc.right)
      pieces.push(acc)
    }
    if (chord.bass) {
      const bass = natural(`/${chord.bass}`, suffixFont, "bass")
      bass.x = edge + suffixSize * 0.12 - bass.left
      pieces.push(bass)
    }
    label = chord.root + suffix + (chord.bass ? `/${chord.bass}` : "")
  }

  // The accidental is overlaid, so charge its ink overhang, not a second advance.
  const ordered = pieces.slice().sort((a, b) => a.x - b.x)
  const inkLeft = Math.min(0, ...ordered.map((piece) => piece.x + piece.left))
  const inkRight = Math.max(...ordered.map((piece) => piece.x + piece.right))
  const width = fonts.runWidth(ordered.map((piece, index) => ({
    text: piece.text, font: piece.font, break: "never",
    extraWidth: (ordered[index + 1]?.x ?? inkRight) - piece.x - piece.advance,
  }))) + ordered[0].x - inkLeft
  return {
    text: label,
    segments: pieces.map(({ text, font, role, x, y }) => ({ text, font, role, x: x - inkLeft, y })),
    width: Math.max(width, inkRight - inkLeft),
    ascent: Math.max(0, ...pieces.map(({ ascent, y }) => ascent - y)),
    descent: Math.max(0, ...pieces.map(({ descent, y }) => descent + y)),
  }
}
