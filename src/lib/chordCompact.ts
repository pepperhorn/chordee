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

const jazz = new Map([["°", "\uE870"], ["ø", "\uE871"], ["Δ", "\uE873"]])
const accidentals = new Map([["b", "\uE260"], ["♭", "\uE260"], ["#", "\uE262"], ["♯", "\uE262"]])
const ACCIDENTAL_GAP = 2.25
const jazzQualities: Record<string, string> = { dim: "°", dim7: "°7", hdim7: "ø7", maj7: "Δ7" }

export function formatChordCompact(chord: Chord | string, style: CompactChordStyle, fonts: CompactChordFonts): CompactChordShape {
  const { size, family, text: textFamily, measure } = fonts
  const rootFont = `${size}px ${family}, serif`
  const stock = typeof chord === "string" ? chord : formatChord(chord)
  const root = typeof chord === "string" ? null : /^([A-G])([b#♭♯])?$/.exec(chord.root)
  const natural = (text: string, font: string, role: Role) => ({ text, font, role, ...measure(text, font), x: 0, y: 0 })
  const pieces: ReturnType<typeof natural>[] = []
  let label = stock
  const suffixSize = size * 0.6
  const suffixFont = `${suffixSize}px ${family}, serif`
  const musicFont = `${suffixSize}px ${textFamily}`

  function append(tokens: string[], x: number, font: string, role: Role) {
    let edge = x
    let previous = ""
    let ascent = 0
    for (const token of tokens) {
      const accidental = accidentals.get(token)
      const glyph = accidental ?? jazz.get(token)
      const part = natural(glyph ?? token, glyph ? musicFont : font, role)
      const gap = !previous ? 0 : accidental || accidentals.has(previous) ? ACCIDENTAL_GAP
        : /\d$/.test(previous) !== /^\d/.test(token) ? suffixSize * 0.12 : 0
      part.x = edge + gap - part.left
      edge = part.x + part.right
      ascent = Math.max(ascent, part.ascent)
      pieces.push(part)
      previous = token
    }
    return { edge, ascent }
  }

  const bassTokens = (bass: string) => `/${bass}`.split(/([b#♭♯])/).filter(Boolean)
  if (typeof chord === "string" || style === "stock") {
    pieces.push(natural(stock, rootFont, "root"))
  } else if (chord.bassOnly && chord.bass) {
    append(bassTokens(chord.bass), 0, rootFont, "bass")
  } else if (!root) {
    pieces.push(natural(stock, rootFont, "root"))
  } else {
    const quality = isLegacyAugmentedTriad(chord.quality, chord.extensions) ? "aug"
      : jazzQualities[chord.quality] ?? getQualitySymbol(chord.quality)
    const extensions = !isLegacyAugmentedTriad(chord.quality, chord.extensions) && chord.extensions?.length
      ? `(${chord.extensions.join("")})` : ""
    const suffix = quality + extensions
    const rootPiece = natural(root[1], rootFont, "root")
    pieces.push(rootPiece)
    const suffixX = rootPiece.right + size * 0.04
    const tokens = suffix.split(/([°øΔ#♯♭]|b(?=\d)|\d+)/).filter(Boolean)
    const run = append(tokens, suffixX, suffixFont, "suffix")
    let edge = tokens.length ? run.edge : rootPiece.right
    const rootAccidental = accidentals.get(root[2])
    if (rootAccidental) {
      const acc = natural(rootAccidental, musicFont, "accidental")
      acc.x = suffixX - acc.left
      acc.y = -Math.max(rootPiece.ascent * 0.35, run.ascent + ACCIDENTAL_GAP + acc.descent)
      edge = Math.max(edge, acc.x + acc.right)
      pieces.push(acc)
    }
    if (chord.bass) append(bassTokens(chord.bass), edge + suffixSize * 0.12, suffixFont, "bass")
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
