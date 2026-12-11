import type { Beat, BeatSlot, Measure, TimeSignature } from "../schema"
import type { GlyphMetricsPx, SmuflFontName, SmuflGlyphName } from "../glyphs/registry"
import { STAVE_HEIGHT } from "../glyphs/registry"
import { engravingRhythm, type EngravedDuration, type EngravedRhythm } from "../slashRhythm"
import { beamFlag, beamLevels, longSlashGlyph, LONG_SLASH_SIZE, PLAIN_SLASH_WIDTH, rhythmGlyph } from "./rhythmGlyphs"
import { measurementCache } from "./cache"

export const COMPACT_RHYTHM_SCALE = 0.7
export const COMPACT_INK_GAP = 4.5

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
  division: string
  time: number
  stem: boolean
  fullStem: boolean
  levels: number
  figure?: string
  restGlyph?: SmuflGlyphName
  ink: { left: number; right: number; top: number; bottom: number }
}

export function measureCompactRhythm(measure: Measure, meter: TimeSignature, font: SmuflFontName, metrics: GlyphMetricsPx) {
  const rhythm = engravingRhythm(measure, meter)
  const events: CompactEvent[] = []
  let hasRhythm = measure.wholeRest || meter.beatUnit !== 4
  if (measure.wholeRest) return { events, hasRhythm, rhythm }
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
        beat, slot, duration, rhythm: engraved, division, levels, fullStem, ink,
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
    const figureSizes = new Map<string, number>()
    for (const { figure } of notes) if (figure) figureSizes.set(figure, (figureSizes.get(figure) ?? 0) + 1)
    for (const event of notes) {
      event.ink = eventInk(event, !!event.figure && figureSizes.get(event.figure)! > 1, font, metrics)
    }
  }
  return { events, hasRhythm, rhythm }
}

function eventInk(event: CompactEvent, beamed: boolean, font: SmuflFontName, metrics: GlyphMetricsPx) {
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
    if (levels && !beamed) {
      const flag = ink(beamFlag(levels, isUp), STAVE_HEIGHT)
      left = Math.min(left, sx + flag.left)
      right = Math.max(right, sx + flag.right)
      top = Math.min(top, sy - flag.ascent)
      bottom = Math.max(bottom, sy + flag.descent)
    } else if (beamed) {
      // Beam edges and partial beams may extend beyond the end stem.
      left = Math.min(left, sx - stemHalf - 7)
      right = Math.max(right, sx + stemHalf + 7)
      const edge = sy + sign * (levels * metrics.beamThickness + (levels - 1) * metrics.beamSpacing)
      top = Math.min(top, edge)
      bottom = Math.max(bottom, edge)
    }
  }
  if (slot.slash.articulation !== "none") {
    left = Math.min(left, -5)
    right = Math.max(right, 5)
    const mark = slot.slash.articulation === "marcato"
      ? levels ? Math.max(-top, bottom) + 8 : 25
      : height / 2 + metrics.articulationOffset + 2
    if (slot.slash.articulation === "marcato" ? isUp : !isUp) top = Math.min(top, -mark)
    else bottom = Math.max(bottom, mark)
  }
  return { left, right, top, bottom }
}
