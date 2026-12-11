import type { Beat, BeatSlot, Measure, TimeSignature } from "../schema"
import type { GlyphMetricsPx, SmuflFontName, SmuflGlyphName } from "../glyphs/registry"
import { STAVE_HEIGHT } from "../glyphs/registry"
import { engravingRhythm, type EngravedDuration, type EngravedRhythm } from "../slashRhythm"
import { beamFlag, beamLevels, longSlashGlyph, LONG_SLASH_SIZE, PLAIN_SLASH_WIDTH, rhythmGlyph } from "./rhythmGlyphs"
import { measurementCache } from "./cache"

export const COMPACT_RHYTHM_SCALE = 0.7
export const COMPACT_INK_GAP = 4.5
export const COMPACT_MARK_GAP = COMPACT_INK_GAP / COMPACT_RHYTHM_SCALE
export const TUPLET_FONT = "10px sans-serif"
export const TUPLET_BRACKET_STROKE = 1

function compactRestGlyph(duration: string): SmuflGlyphName {
  switch (duration) {
    case "whole": return "restWhole"
    case "half": return "restHalf"
    case "eighth":
    case "eighthTriplet": return "rest8th"
    case "sixteenth":
    case "sixteenthTriplet": return "rest16th"
    case "thirtySecond": return "rest32nd"
    default: return "restQuarter"
  }
}

export interface CompactEvent {
  beat: Beat
  slot: BeatSlot
  duration?: EngravedDuration
  rhythm?: EngravedRhythm
  time: number
  stem: boolean
  fullStem: boolean
  levels: number
  figure?: string
  restGlyph?: SmuflGlyphName
  ink: { left: number; right: number; top: number; bottom: number; marcatoY?: number }
}

export interface CompactTuplet {
  beatId: string
  label: string
  y: number
  numberLeft: number
  numberRight: number
  bracket?: { y: number; hookY: number }
  top: number
  bottom: number
}

export function measureCompactRhythm(measure: Measure, meter: TimeSignature, font: SmuflFontName, metrics: GlyphMetricsPx) {
  const rhythm = engravingRhythm(measure, meter)
  const events: CompactEvent[] = []
  const tuplets: CompactTuplet[] = []
  let hasRhythm = measure.wholeRest || meter.beatUnit !== 4
  if (measure.wholeRest) return { events, hasRhythm, rhythm, tuplets }
  for (const [beatIndex, beat] of measure.beats.entries()) {
    const mixed = beat.slots.some((slot) => rhythm?.has(slot.id))
    let previous: CompactEvent | undefined
    const notes: CompactEvent[] = []
    for (const [index, slot] of beat.slots.entries()) {
      const engraved = rhythm?.get(slot.id)
      if (engraved?.covered) continue
      const duration = engraved?.duration
      const division = duration ?? beat.division
      const slash = slot.slash
      const levels = beamLevels(division)
      const fullStem = !!levels || division === "half" || division === "quarterTriplet"
      const ink = { left: 0, right: 0, top: 0, bottom: 0 }
      const event: CompactEvent = {
        beat, slot, duration, rhythm: engraved, levels, fullStem, ink,
        time: beatIndex + index / beat.slots.length,
        stem: division !== "whole" && (fullStem || slash.stem),
        restGlyph: slash.rest ? compactRestGlyph(division) : undefined,
      }
      if (!slash.rest && levels) {
        const connects = previous?.slot.slash.stemDirection === slash.stemDirection &&
          (!mixed || (previous.rhythm &&
            Math.round((event.time - previous.time) * beat.slots.length * previous.rhythm.step) === previous.rhythm.ticks))
        event.figure = connects ? previous?.figure : slot.id
        previous = event
      } else if (mixed) previous = undefined
      events.push(event)
      notes.push(event)
      hasRhythm ||= beat.division !== "quarter" || slash.rest || slash.tied || slash.stem ||
        slash.articulation !== "none" || (duration !== undefined && duration !== "quarter")
    }
    const figures = new Map<string, { count: number; levels: number }>()
    for (const { figure, levels } of notes) {
      if (!figure) continue
      const prev = figures.get(figure)
      figures.set(figure, { count: (prev?.count ?? 0) + 1, levels: Math.max(prev?.levels ?? 0, levels) })
    }
    for (const event of notes) {
      const figure = event.figure ? figures.get(event.figure) : undefined
      event.ink = eventInk(event, figure && figure.count > 1 ? figure.levels : 0, font, metrics)
    }
    if (notes.length && beat.division.endsWith("Triplet")) {
      const firstSound = notes.find(({ restGlyph }) => !restGlyph)
      const direction = firstSound?.slot.slash.stemDirection ?? "up"
      const continuousBeam = firstSound?.figure && figures.get(firstSound.figure)?.count === notes.length
      tuplets.push(measureTuplet(beat, notes, direction, !continuousBeam))
    }
  }
  return { events, hasRhythm, rhythm, tuplets }
}

function measureTuplet(beat: Beat, notes: CompactEvent[], direction: "up" | "down", bracket: boolean): CompactTuplet {
  const sign = direction === "down" ? 1 : -1
  const edge = direction === "down"
    ? Math.max(...notes.map(({ ink }) => ink.bottom))
    : Math.min(...notes.map(({ ink }) => ink.top))
  const label = beat.division === "sixteenthTriplet" ? "6" : "3"
  const ink = measurementCache.measureInk(label, TUPLET_FONT)
  const hookDepth = 3
  const near = edge + sign * (COMPACT_MARK_GAP + (bracket ? hookDepth + TUPLET_BRACKET_STROKE / 2 : 0))
  const y = near + (direction === "down" ? ink.ascent : -ink.descent)
  const bracketY = y + (ink.descent - ink.ascent) / 2
  const hookY = bracketY - sign * hookDepth
  const halfStroke = bracket ? TUPLET_BRACKET_STROKE / 2 : 0
  return {
    beatId: beat.id, label, y, numberLeft: ink.left - ink.advance / 2, numberRight: ink.right - ink.advance / 2,
    bracket: bracket ? { y: bracketY, hookY } : undefined,
    top: bracket ? Math.min(y - ink.ascent, hookY - halfStroke, bracketY - halfStroke) : y - ink.ascent,
    bottom: bracket ? Math.max(y + ink.descent, hookY + halfStroke, bracketY + halfStroke) : y + ink.descent,
  }
}

function eventInk(event: CompactEvent, beamStack: number, font: SmuflFontName, metrics: GlyphMetricsPx) {
  const { slot, restGlyph, levels, stem, fullStem, duration } = event
  const isUp = slot.slash.stemDirection === "up"
  const fam = `${font}, Petaluma, Bravura, serif`
  const ink = (text: string, size: number) => measurementCache.measureInk(text, `${size}px ${fam}`)
  if (restGlyph) {
    const rest = rhythmGlyph(font, restGlyph, STAVE_HEIGHT)
    const bounds = ink(rest.char, STAVE_HEIGHT)
    const ledger = restGlyph === "restHalf" || restGlyph === "restWhole" ? rest.width / 2 + 2 : 0
    const y = restGlyph === "restWhole" ? -8 : 0
    return {
      left: Math.min(-ledger, rest.offsetX + bounds.left), right: Math.max(ledger, rest.offsetX + bounds.right),
      top: y - bounds.ascent, bottom: y + bounds.descent,
    }
  }
  const glyph = longSlashGlyph(duration ?? "")
  const head = glyph && rhythmGlyph(font, glyph, LONG_SLASH_SIZE)
  const width = levels ? metrics.slashNoteheadWidth : PLAIN_SLASH_WIDTH
  const height = levels ? metrics.slashNoteheadHeight : 12
  const stroke = metrics.slashNoteheadThickness / 2
  const glyphBounds = head && ink(head.char, LONG_SLASH_SIZE)
  let left = head && glyphBounds ? head.offsetX + glyphBounds.left : -width / 2 - stroke
  let right = head && glyphBounds ? head.offsetX + glyphBounds.right : width / 2 + stroke
  let top = head && glyphBounds ? head.offsetY - glyphBounds.ascent : -height / 2 - stroke
  let bottom = head && glyphBounds ? head.offsetY + glyphBounds.descent : height / 2 + stroke
  if (stem) {
    const sign = isUp ? -1 : 1
    const sx = (head?.width ?? width) / 2 * -sign
    const sy = ((head?.height ?? height) / 2 + metrics.stemLength * (fullStem ? 1 : 0.5)) * sign
    const stemHalf = metrics.stemThickness / 2
    left = Math.min(left, sx - stemHalf)
    right = Math.max(right, sx + stemHalf)
    top = Math.min(top, sy - stemHalf)
    bottom = Math.max(bottom, sy + stemHalf)
    if (levels && !beamStack) {
      const flag = ink(beamFlag(levels, isUp), STAVE_HEIGHT)
      left = Math.min(left, sx + flag.left)
      right = Math.max(right, sx + flag.right)
      top = Math.min(top, sy - flag.ascent)
      bottom = Math.max(bottom, sy + flag.descent)
    } else if (beamStack) {
      // Beam edges and partial beams may extend beyond the end stem.
      left = Math.min(left, sx - stemHalf - 7)
      right = Math.max(right, sx + stemHalf + 7)
      const edge = sy + sign * (beamStack * metrics.beamThickness + (beamStack - 1) * metrics.beamSpacing)
      top = Math.min(top, edge - stemHalf)
      bottom = Math.max(bottom, edge + stemHalf)
    }
  }
  let marcatoY: number | undefined
  if (slot.slash.articulation === "marcato") {
    const sign = isUp ? -1 : 1
    const halfStroke = metrics.stemThickness / 2
    const edge = isUp ? top : bottom
    const near = edge + sign * (COMPACT_MARK_GAP + halfStroke)
    const far = near + sign * (4 + halfStroke)
    left = Math.min(left, -3 - halfStroke)
    right = Math.max(right, 3 + halfStroke)
    top = Math.min(top, far)
    bottom = Math.max(bottom, far)
    marcatoY = near
  } else if (slot.slash.articulation !== "none") {
    left = Math.min(left, -5)
    right = Math.max(right, 5)
    const mark = height / 2 + metrics.articulationOffset + 2
    if (isUp) bottom = Math.max(bottom, mark)
    else top = Math.min(top, -mark)
  }
  return { left, right, top, bottom, marcatoY }
}
