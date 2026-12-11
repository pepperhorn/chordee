import { formatChordCompact } from "../chordCompact"
import { chordToNashville, formatNashville } from "../nashville"
import { optionalGroups, validOptionalGroups, type OptionalOnset } from "../optionalGroups"
import type { ChordChart } from "../schema"
import { formatChord } from "../utils"
import { computeVoltaSlices } from "../voltaState"
import { measureRich, measurementCache } from "./cache"
import { DEFAULT_SPACING, getMeasureBarlineWidths, getStaveMetrics } from "./constants"
import type { LayoutBar, LayoutConfig, LayoutOptionalChord, LayoutResult } from "./types"

const ATTACHMENT_GAP = 1.5
const CHORD_GAP = 4
const ROW_PAD = 4
const MIN_BEAT_SCALE = 0.75
type Glyph = LayoutOptionalChord["glyphs"][number]
type MeasuredChord = Omit<LayoutOptionalChord, "x" | "scaleX"> & {
  anchor: number
  slotWidth: number
  chordCenter: number
}

function optionalFonts(config: LayoutConfig) {
  const [, rawSize = "18", family = "PetalumaScript"] = /([\d.]+)px (.*)/.exec(config.fonts.chord) ?? []
  const chordScale = config.spacing.lineHeight / DEFAULT_SPACING.lineHeight
  const chordSize = Number(rawSize) * (config.print ? 1 : chordScale)
  const nashvilleSize = 22 * chordScale
  const font = `${chordSize}px ${family}, serif`
  return { font, family, chordScale, chordSize, nashvilleSize }
}

function measureItem(chord: OptionalOnset["optional"]["chord"], leading: string, trailing: string, config: LayoutConfig,
  fonts: ReturnType<typeof optionalFonts>) {
  const compact = config.compact
  const nashville = config.notationDisplay === "nashville"
  const size = Math.round((compact?.chordSize ?? (compact ? 29 : nashville ? fonts.nashvilleSize : fonts.chordSize)) * 0.8)
  const chordFamily = nashville ? "sans-serif" : compact?.chordFont ?? fonts.family
  const font = `${size}px ${chordFamily}, serif`
  const text = nashville ? formatNashville(chordToNashville(chord, config.chartKey)) : formatChord(chord)
  const shape = formatChordCompact(nashville ? text : chord, compact?.chordStyle ?? "stock", {
    family: chordFamily,
    text: compact?.musicFont === "Bravura" ? "BravuraText, Bravura, PetalumaText, serif" : "PetalumaText, serif",
    size,
    measure: (value, itemFont) => measurementCache.measureInk(value, itemFont),
    runWidth: measureRich,
  })
  const chordGlyphs = shape.segments.map((segment) => ({
    ...segment, ...measurementCache.measureInk(segment.text, segment.font), part: "chord" as const,
  }))
  const left = Math.min(...chordGlyphs.map((glyph) => glyph.x + glyph.left))
  const right = Math.max(...chordGlyphs.map((glyph) => glyph.x + glyph.right))
  const chordWidth = right - left
  let edge = 0
  let ascent = 0
  let descent = 0
  const glyphs: Glyph[] = []
  function append(glyph: Glyph, top: number, bottom: number) {
    glyphs.push(glyph)
    ascent = Math.max(ascent, top - glyph.y)
    descent = Math.max(descent, bottom + glyph.y)
  }
  function mark(value: string, part: Glyph["part"]) {
    const ink = measurementCache.measureInk(value, font)
    append({ text: value, font, x: edge - ink.left, y: 0, part }, ink.ascent, ink.descent)
    edge += ink.right - ink.left
  }
  if (leading) {
    mark(leading, leading === "(" ? "open" : "continuation")
    edge += ATTACHMENT_GAP
  }
  const chordCenter = edge + chordWidth / 2
  for (const glyph of chordGlyphs) {
    append({ text: glyph.text, font: glyph.font, x: glyph.x + edge - left, y: glyph.y, part: "chord" }, glyph.ascent, glyph.descent)
  }
  edge += chordWidth
  if (trailing) {
    edge += ATTACHMENT_GAP
    mark(trailing, trailing === ")" ? "close" : "continuation")
  }
  const advance = measureRich(glyphs.map(({ text, font, x }, i) => ({
    text, font, break: "never",
    extraWidth: (glyphs[i + 1]?.x ?? edge) - x - measurementCache.measureInk(text, font).advance,
  }))) + glyphs[0].x
  return { text, glyphs, width: Math.max(edge, advance), ascent, descent, chordCenter }
}

function primaryClearance(bars: LayoutBar[], config: LayoutConfig, fonts: ReturnType<typeof optionalFonts>, hasVolta: boolean) {
  if (config.compact) return hasVolta ? 8 : 0
  const { chordBaseline, voltaBracketOffset, hintTextOffset } = getStaveMetrics(fonts.chordScale)
  let clearance = hasVolta ? -voltaBracketOffset + 2 : 0
  for (const bar of bars) {
    if (!config.print && (bar.startBarline?.startsWith("repeat") || bar.endBarline?.startsWith("repeat"))) {
      clearance = Math.max(clearance, -hintTextOffset + 12)
    }
    for (const { slots } of bar.beats) for (const { chord, nashville } of slots) {
      if (chord) clearance = Math.max(clearance, measurementCache.measureInk(chord.text, fonts.font).ascent - chordBaseline)
      if (nashville) {
        const font = nashville.primary ? `600 ${fonts.nashvilleSize}px sans-serif` : "500 14px sans-serif"
        clearance = Math.max(clearance, measurementCache.measureInk(nashville.text, font).ascent - chordBaseline - nashville.y)
      }
    }
  }
  return clearance
}

function placeRow(items: MeasuredChord[], left: number, right: number): LayoutOptionalChord[] {
  const gap = Math.min(CHORD_GAP, (right - left) / (items.length * 4))
  // Leave room for the following symbols before choosing a position.
  // Keep each symbol's centre within its original slot whenever possible.
  function fit(scale: number, stayOnBeat: boolean) {
    const latest = Array<number>(items.length)
    let edge = right
    for (let i = items.length - 1; i >= 0; i--) {
      const { anchor, slotWidth, chordCenter, width } = items[i]
      latest[i] = Math.min(edge - width * scale, stayOnBeat ? anchor + slotWidth / 2 - chordCenter * scale : Infinity)
      edge = latest[i] - gap
    }
    const positions = []
    edge = left
    for (const [index, { anchor, slotWidth, chordCenter, width }] of items.entries()) {
      const ideal = anchor - chordCenter * scale
      const earliest = Math.max(edge, stayOnBeat ? ideal - slotWidth / 2 : -Infinity)
      if (earliest > latest[index] + 1e-7) return
      const x = Math.max(earliest, Math.min(ideal, latest[index]))
      positions.push(x)
      edge = x + width * scale + gap
    }
    return positions
  }

  let scaleX = 1
  let positions = fit(scaleX, true)
  if (!positions) {
    if (fit(MIN_BEAT_SCALE, true)) {
      let low = MIN_BEAT_SCALE
      let high = 1
      for (let i = 0; i < 8; ++i) {
        const middle = (low + high) / 2
        if (fit(middle, true)) low = middle
        else high = middle
      }
      scaleX = low
      positions = fit(low, true)
    } else {
      const ink = items.reduce((sum, { width }) => sum + width, 0)
      scaleX = Math.min(1, (right - left - gap * (items.length - 1)) / ink)
      positions = fit(scaleX, false)
    }
  }
  return items.map(({ anchor, slotWidth, chordCenter, ...item }, index) => {
    const x = positions![index]
    const center = x + chordCenter * scaleX
    return {
      ...item, x, scaleX,
      ...(Math.abs(center - anchor) > slotWidth / 2 + 0.01 && { displaced: { anchor, center } }),
    }
  })
}

/** Decorate already-packed systems. Alternatives never enter width budgeting. */
export function addOptionalRows(layout: LayoutResult, chart: ChordChart, config: LayoutConfig): LayoutResult {
  const barLines = new Map<string, number>()
  layout.lines.forEach(({ elements }, index) => {
    for (const bar of elements) if (bar.type === "bar") barLines.set(bar.measureId, index)
  })
  const onsets = new Map<string, { onset: OptionalOnset; leading: string; trailing: string }[]>()
  for (const section of chart.sections) {
    if (!validOptionalGroups(section)) continue
    for (const group of optionalGroups(section).values()) {
      for (const [index, onset] of group.entries()) {
        const line = barLines.get(onset.measure.id)
        const leading = index === 0 ? "(" : barLines.get(group[index - 1].measure.id) !== line ? "…" : ""
        const trailing = index === group.length - 1 ? ")" : barLines.get(group[index + 1].measure.id) !== line ? "…" : ""
        const bar = onsets.get(onset.measure.id) ?? []
        bar.push({ onset, leading, trailing })
        onsets.set(onset.measure.id, bar)
      }
    }
  }
  if (!onsets.size) return layout

  const voltas = computeVoltaSlices(chart)
  const fonts = optionalFonts(config)
  const offsets = new Map<string, number>()
  let offset = 0
  const lines = layout.lines.map((line) => {
    const bars = line.elements.filter((el): el is LayoutBar => el.type === "bar")
    const measured = bars.flatMap((bar): MeasuredChord[] => {
      const source = onsets.get(bar.measureId)
      if (!source?.length) return []
      return source.map(({ onset, leading, trailing }) => {
        const beat = bar.beats[onset.beatIndex]
        const slot = beat.slots[onset.slotIndex]
        const symbol = measureItem(onset.optional.chord, leading, trailing, config, fonts)
        return {
          ...symbol, slotWidth: slot.width, groupId: onset.optional.groupId,
          anchor: bar.x + beat.x + slot.x + slot.width / 2,
          target: { sectionId: bar.sectionId, measureId: bar.measureId, beatId: beat.beatId, slotId: slot.slotId },
        }
      })
    })
    const y = line.y + offset
    let optionalRow: LayoutResult["lines"][number]["optionalRow"]
    if (measured.length) {
      const first = bars[0]
      const last = bars[bars.length - 1]
      const firstBeat = first.beats.find((beat) => beat.slots.length)
      const contentStart = firstBeat ? firstBeat.x + firstBeat.slots[0].x : 0
      const { end } = getMeasureBarlineWidths({ barlineEnd: last.endBarline })
      const left = first.x + Math.max(ROW_PAD, contentStart)
      const right = Math.max(left + 1, last.x + last.width - end - ROW_PAD)
      const items = placeRow(measured, left, right)
      const ascent = Math.max(...items.map((item) => item.ascent))
      const descent = Math.max(...items.map((item) => item.descent))
      const hasVolta = bars.some((bar) => voltas.has(bar.measureId))
      const clearance = primaryClearance(bars, config, fonts, hasVolta)
      const leadingSpace = items.some(({ displaced }) => displaced) ? 6 : 0
      const height = Math.ceil(ROW_PAD * 2 + ascent + descent + clearance + leadingSpace)
      optionalRow = { y: ROW_PAD + ascent, height, items }
      offset += height
    }
    for (const bar of bars) offsets.set(bar.measureId, offset)
    return optionalRow ? { ...line, y, height: line.height + optionalRow.height, optionalRow } : { ...line, y }
  })
  const entries = layout.positionMap.entries.map((entry) => ({
    ...entry, rect: { ...entry.rect, y: entry.rect.y + (offsets.get(entry.target.measureId) ?? 0) },
  }))
  return { ...layout, lines, totalHeight: layout.totalHeight + offset, positionMap: { entries } }
}
