import { getQualitySymbol, formatChord, isLegacyAugmentedTriad } from "./utils"
import type { Chord } from "./schema"
import { bassFontSize, slashFontSize, stackSlashRuns } from "./layout/slashChord"

export type CompactChordStyle = "compact" | "stock"
type Role = "root" | "accidental" | "suffix" | "slash" | "bass"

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
const accidentals = new Map([["b", "\uED60"], ["♭", "\uED60"], ["♮", "\uED61"], ["#", "\uED62"], ["♯", "\uED62"]])
const ACCIDENTAL_GAP = 2.25
const jazzQualities: Record<string, string> = { dim: "°", dim7: "°7", hdim7: "ø7", maj7: "Δ7" }

export function formatChordCompact(chord: Chord | string, style: CompactChordStyle, fonts: CompactChordFonts): CompactChordShape {
  const { size, family, text: textFamily, measure } = fonts
  const rootFont = `${size}px ${family}, serif`
  const stock = typeof chord === "string" ? chord : formatChord(chord)
  const stockStyle = style === "stock"
  const root = typeof chord === "string" ? null : /^([A-G])([b#♭♮♯])?$/.exec(chord.root)
  const natural = (text: string, font: string, role: Role) => ({ text, font, role, ...measure(text, font), x: 0, y: 0 })
  let pieces: ReturnType<typeof natural>[] = []
  let label = stock
  const suffixSize = size * 0.6
  const digitGap = suffixSize * 0.12
  const suffixFont = `${suffixSize}px ${family}, serif`
  const suffixMusicFont = `${suffixSize}px ${textFamily}`
  const pitchMusicFont = `${size}px ${textFamily}`

  function append(tokens: string[], x: number, font: string, role: Role, glyphFont = suffixMusicFont) {
    let edge = x
    let previous = ""
    let ascent = 0
    for (const token of tokens) {
      const accidental = stockStyle ? undefined : accidentals.get(token)
      const glyph = stockStyle ? undefined : accidental ?? jazz.get(token)
      const part = natural(glyph ?? token, glyph ? glyphFont : font, role)
      if (accidental) part.y = -part.descent
      const gap = !previous ? 0 : !stockStyle && (accidental || accidentals.has(previous)) ? ACCIDENTAL_GAP
        : /\d$/.test(previous) !== /^\d/.test(token) ? digitGap : 0
      part.x = edge + gap - part.left
      edge = part.x + part.right
      ascent = Math.max(ascent, part.ascent - part.y)
      pieces.push(part)
      previous = token
    }
    return ascent
  }

  const bassTokens = (text: string) => stockStyle ? [text] : text.split(/([b#♭♮♯])/).filter(Boolean)

  function stackBass(bass: string) {
    const upper = pieces.length
    const bassSize = bassFontSize(size)
    append(bassTokens(bass), 0, `${bassSize}px ${family}, serif`, "bass", `${bassSize}px ${textFamily}`)
    const slash = natural("/", `${slashFontSize(size)}px ${family}, serif`, "slash")
    pieces = stackSlashRuns(pieces.slice(0, upper), slash, pieces.slice(upper), size)
  }

  if (typeof chord === "string") {
    pieces.push(natural(stock, rootFont, "root"))
  } else if (chord.bassOnly && chord.bass) {
    append(bassTokens(`/${chord.bass}`), 0, rootFont, "bass", pitchMusicFont)
  } else if (!root) {
    pieces.push(natural(chord.bass ? stock.slice(0, -chord.bass.length - 1) : stock, rootFont, "root"))
    if (chord.bass) stackBass(chord.bass)
  } else {
    const legacyAugmented = isLegacyAugmentedTriad(chord.quality, chord.extensions)
    const quality = legacyAugmented ? "aug"
      : jazzQualities[chord.quality] ?? getQualitySymbol(chord.quality)
    const extensions = !legacyAugmented && chord.extensions?.length
      ? `(${chord.extensions.join("")})` : ""
    const bass = chord.bass ? `/${chord.bass}` : ""
    const suffix = stockStyle ? stock.slice(root[1].length, stock.length - bass.length) : quality + extensions
    const rootPiece = natural(root[1], rootFont, "root")
    pieces.push(rootPiece)
    const rootGap = size * 0.04
    const suffixGap = /^\d/.test(suffix) ? digitGap : rootGap
    const tokens = suffix.split(stockStyle ? /(\d+)/ : /([°øΔ#♯♭♮]|b(?=\d)|\d+)/).filter(Boolean)
    const suffixAscent = append(tokens, rootPiece.right + suffixGap, suffixFont, "suffix")
    const rootAccidental = stockStyle ? undefined : accidentals.get(root[2])
    if (rootAccidental) {
      const acc = natural(rootAccidental, pitchMusicFont, "accidental")
      acc.x = rootPiece.right + rootGap - acc.left
      acc.y = -Math.max(rootPiece.ascent * 0.35, suffixAscent + ACCIDENTAL_GAP) - acc.descent
      pieces.push(acc)
    }
    if (chord.bass) stackBass(chord.bass)
    if (!stockStyle) label = chord.root + suffix + bass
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
