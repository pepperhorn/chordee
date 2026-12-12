import type { BeatSlot, ChordChart, Measure, Section } from "../schema"
import { formatChordCompact, type ChordInk, type CompactChordShape } from "../chordCompact"
import { resolveMetricsPx, DEFAULT_SMUFL_FONT } from "../glyphs/registry"
import type { EngravedRhythm } from "../slashRhythm"
import { keyRegions, signatureAccidentals } from "../keyRegions"
import { barsFit, packBalancedBars, rowWidth } from "./barPacking"
import { measurementCache } from "./cache"
import { COMPACT_INK_GAP, COMPACT_RHYTHM_SCALE, measureCompactRhythm, type CompactEvent, type CompactTuplet } from "./compactRhythm"
import { getMeasureBarlineWidths } from "./constants"
import { connectSlashTies } from "./slashTies"
import { inlineSignatureX, openingSignatureGap } from "./signatureSpacing"
import type { LayoutBar, LayoutBeat, LayoutConfig, LayoutLine, LayoutResult, LayoutSlot } from "./types"

const EDGE = 6
const BAR_PADDING = 3
const CHORD_GAP = 4
const SYSTEM_GAP = 8
export const COMPACT_SIGNATURE_SCALE = 0.65

interface CompactBarInfo {
  section: Section
  measure: Measure
  shapes: Map<string, { chord?: CompactChordShape; number?: CompactChordShape }>
  lyrics: string
  lyricInk?: ChordInk
  rhythm?: Map<string, EngravedRhythm>
  chords: { id: string; time: number; width: number }[]
  events: CompactEvent[]
  tuplets: CompactTuplet[]
  hasRhythm: boolean
  signatureWidth: number
  timeWidth: number
  showClef: boolean
  keyName?: string
  previousKey?: string
  timeSignature?: LayoutBar["timeSignature"]
}

function sweep(
  events: CompactEvent[], start: number, end: number, beats: number,
) {
  let edge = start - COMPACT_INK_GAP
  return events.map((event) => {
    const { left, right } = event.ink
    const beatX = start + (event.time + 0.5 / event.beat.slots.length) / beats * (end - start)
    const x = Math.max(Math.min(beatX, end - right * COMPACT_RHYTHM_SCALE),
      edge + COMPACT_INK_GAP - left * COMPACT_RHYTHM_SCALE)
    edge = x + right * COMPACT_RHYTHM_SCALE
    return { event, x, edge }
  })
}

function placeContents(bar: CompactBarInfo, width: number, rhythm: boolean, inlineWidth: number) {
  const { start, end } = getMeasureBarlineWidths(bar.measure)
  const left = start + BAR_PADDING + inlineWidth
  const right = width - end - BAR_PADDING + inlineWidth
  const span = right - left
  const beatCount = bar.measure.beats.length || bar.section.timeSignature.beats
  // Keep the preferred beat grid where possible, but leave room for the
  // measured ink of the following chords before pushing this bar to a wider row.
  let limit = right + CHORD_GAP
  const latest = bar.chords.map(() => 0)
  for (let i = bar.chords.length - 1; i >= 0; i--) {
    limit -= bar.chords[i].width + CHORD_GAP
    latest[i] = limit
  }
  let chordEdge = left - CHORD_GAP
  const chords = new Map(bar.chords.map(({ id, time, width: chordWidth }, index) => {
    const at = bar.chords.length === 2 ? index / 2 : time / beatCount
    const x = Math.max(Math.min(left + at * span, latest[index]), chordEdge + CHORD_GAP)
    chordEdge = x + chordWidth
    return [id, x] as const
  }))
  const events = rhythm ? sweep(bar.events, left, right, beatCount) : []
  const lyricX = left - Math.min(0, bar.lyricInk?.left ?? 0)
  const overflow = Math.max(chordEdge, events.at(-1)?.edge ?? left, lyricX + (bar.lyricInk?.right ?? 0)) - right
  return { chords, events, left, lyricX, overflow }
}

export function computeCompactLayout(
  chart: ChordChart, config: LayoutConfig, chordText: (slot: BeatSlot) => string,
  nashvilleText: (slot: BeatSlot, key: string) => string,
): LayoutResult {
  const options = config.compact!
  const display = config.notationDisplay
  const musicFont = options.musicFont ?? DEFAULT_SMUFL_FONT
  const metrics = options.glyphMetrics ?? resolveMetricsPx(musicFont)
  const size = options.chordSize ?? Math.round(metrics.chordFontSize * 1.6)
  const timeFont = options.timeFont ?? `700 ${metrics.timeSigFontSize * COMPACT_SIGNATURE_SCALE}px PetalumaScript, serif`
  const lyricFont = options.lyricFont ?? "11px Inter, system-ui, sans-serif"
  const shapes = new Map<string, CompactChordShape>()
  const shape = (chord: NonNullable<BeatSlot["chord"]> | string, number = false, secondary = false) => {
    const key = JSON.stringify([chord, number, secondary])
    let value = shapes.get(key)
    if (!value) {
      value = formatChordCompact(chord, options.chordStyle, {
        family: number ? "Poppins, sans-serif" : options.chordFont ?? "PetalumaScript",
        // BravuraText has the chord glyphs but Chromium can reject its cmap.
        text: musicFont === "Bravura" ? "BravuraText, Bravura, PetalumaText, serif" : "PetalumaText, serif",
        size: secondary ? Math.round(size * 0.48) : size,
        measure: (text, font) => measurementCache.measureInk(text, font),
        runWidth: (items) => measurementCache.measureRich(items, `compact:${size}:${options.chordStyle}:`),
      })
      shapes.set(key, value)
    }
    return value
  }

  const { showKeySignature, showClef, clef } = chart.meta
  const clefSize = Math.round(metrics.clefFontSize * (options.clefScale ?? 1))
  const clefWidth = showClef && clef !== "none" ? clefSize : 0
  const advance = Math.round(clefSize * metrics.accidentalFontRatio) * 0.7
  const keyWidth = (count: number, withClef: number) => withClef || count
    ? (withClef + count * advance + 8) * COMPACT_SIGNATURE_SCALE : 0
  const regions = showKeySignature ? keyRegions(chart) : undefined

  const lines: LayoutLine[] = []
  const entries: LayoutResult["positionMap"]["entries"] = []
  let y = 6
  let opening = true
  let previousMeter = ""
  let incomingTie = false
  let contentWidth = config.containerWidth

  for (const section of chart.sections) {
    let meter = section.timeSignature
    const bars = section.measures.map((measure, barIndex): CompactBarInfo => {
      meter = measure.timeSignature ?? meter
      const meterKey = `${meter.beats}/${meter.beatUnit}`
      const timeSignature = (barIndex === 0 && section.showTimeSignature === "always") ||
        (meterKey !== previousMeter && !(barIndex === 0 && section.showTimeSignature === "never"))
        ? meter : undefined
      const region = regions?.get(measure)
      const keyName = region?.key ?? config.chartKey
      const count = showKeySignature && (opening || region?.previousKey !== undefined)
        ? signatureAccidentals(keyName, clef, region?.previousKey).length : 0
      const signatureWidth = keyWidth(count, opening ? clefWidth : 0)
      const timeWidth = timeSignature ? Math.ceil(Math.max(
        measurementCache.measureText(String(meter.beats), timeFont),
        measurementCache.measureText(String(meter.beatUnit), timeFont),
      )) + 8 : 0
      const previousKey = count ? region?.previousKey : undefined
      const showClef = opening && signatureWidth > 0
      opening = false
      previousMeter = meterKey

      const rhythm = measureCompactRhythm(measure, meter, musicFont, metrics)
      const hasRhythm = rhythm.hasRhythm || incomingTie
      const last = rhythm.events.at(-1)
      incomingTie = !!last?.slot.slash.tied && !last?.slot.slash.rest

      const chordShapes: CompactBarInfo["shapes"] = new Map()
      const chords: CompactBarInfo["chords"] = []
      for (const [beatIndex, beat] of measure.beats.entries()) {
        for (const [si, slot] of beat.slots.entries()) {
          const chordLabel = display === "nashville" ? "" : chordText(slot)
          const numberLabel = display === "chords" ? ""
            : nashvilleText(slot, config.chartKey) || (display === "nashville" && slot.noChord ? "N.C." : "")
          if (!chordLabel && !numberLabel) continue
          const chord = chordLabel ? shape(slot.chord && !slot.noChord ? slot.chord : chordLabel) : undefined
          const number = numberLabel ? shape(numberLabel, true, display === "both") : undefined
          chordShapes.set(slot.id, { chord, number })
          chords.push({ id: slot.id, time: beatIndex + si / beat.slots.length, width: Math.max(chord?.width ?? 0, number?.width ?? 0) })
        }
      }
      const lyrics = options.lyrics ? measure.beats.flatMap(({ lyrics }) => lyrics ? [lyrics] : []).join(" ") : ""
      const lyricInk = lyrics ? measurementCache.measureInk(lyrics, lyricFont) : undefined
      return { section, measure, chords, shapes: chordShapes, lyrics, lyricInk, rhythm: rhythm.rhythm, events: rhythm.events, tuplets: rhythm.tuplets,
        hasRhythm, signatureWidth, timeWidth, showClef, timeSignature, keyName: region?.key, previousKey }
    })

    if (!bars.length) continue
    const rowGeometry = (row: CompactBarInfo[]) => {
      const hasRhythm = row.some(({ hasRhythm }) => hasRhythm)
      const rowShapes = row.flatMap((bar) => [...bar.shapes.values()])
      const upper = Math.max(size * 0.72, ...rowShapes.map(({ chord, number }) => {
        const ascent = chord?.ascent ?? 0
        return display === "both" && number ? ascent + number.ascent + number.descent + 3 : Math.max(ascent, number?.ascent ?? 0)
      }))
      const descent = Math.max(0, ...rowShapes.map(({ chord, number }) =>
        Math.max(chord?.descent ?? 0, display === "nashville" ? number?.descent ?? 0 : 0)))
      const chordY = Math.ceil(upper + 4)
      const rowEnd = chordY + descent
      const rowEvents = hasRhythm ? row.flatMap((bar) => bar.events) : []
      const rowTuplets = row.flatMap(({ tuplets }) => tuplets)
      const top = Math.min(-6, ...rowEvents.map(({ ink }) => ink.top), ...rowTuplets.map(({ top }) => top))
      const bottom = Math.max(15, ...rowEvents.map(({ ink }) => ink.bottom), ...rowTuplets.map(({ bottom }) => bottom))
      const rhythmY = hasRhythm ? rowEnd + COMPACT_INK_GAP - top * COMPACT_RHYTHM_SCALE : undefined
      const signatureY = Math.max(0, chordY - 23)
      const contentEnd = Math.max((rhythmY ?? rowEnd) + (hasRhythm ? bottom * COMPACT_RHYTHM_SCALE : 0),
        row.some(({ signatureWidth, timeWidth }) => signatureWidth || timeWidth) ? signatureY + 34 : 0)
      const lyricAscent = Math.max(0, ...row.map(({ lyricInk }) => lyricInk?.ascent ?? 0))
      const lyricDescent = Math.max(0, ...row.map(({ lyricInk }) => lyricInk?.descent ?? 0))
      const lyricsY = contentEnd + 6 + lyricAscent
      const lineBottom = Math.ceil(lyricAscent ? lyricsY + lyricDescent + 4 : contentEnd + 4)
      return { hasRhythm, chordY, rhythmY, signatureY, lyricsY, lineBottom }
    }
    const barInsets = (row: CompactBarInfo[], lineBottom: number) => row.map((bar, index) => {
      const before = bar.signatureWidth + bar.timeWidth
      if (bar.previousKey === undefined) return { before, inline: 0, keyX: 0 }
      const barline = [bar.measure, (lineBottom - 4) / 1.35, options.barlineScale, options.barlineFont] as const
      if (index === 0) {
        const gap = openingSignatureGap(...barline)
        return { before: before + gap, inline: 0, keyX: -(before + gap) }
      }
      const keyX = inlineSignatureX(...barline)
      const { start } = getMeasureBarlineWidths(bar.measure)
      return { before: 0, inline: keyX - start + before, keyX }
    })
    const available = (insets: ReturnType<typeof barInsets>) =>
      config.containerWidth - EDGE * 2 - rowWidth(insets.map(({ before, inline }) => before + inline))
    const barLines = packBalancedBars(bars, (row) => {
      const insets = barInsets(row, row.some(({ previousKey }) => previousKey !== undefined) ? rowGeometry(row).lineBottom : 0)
      const space = available(insets)
      const width = space / row.length
      const rhythm = row.some(({ hasRhythm }) => hasRhythm)
      if (width <= 0) return false
      return barsFit(row.map((bar, i) => width + Math.max(0, placeContents(bar, width, rhythm, insets[i].inline).overflow)), space + 1e-7)
    }, { avoidGrowingRows: true })
    if (section.name || section.rehearsalMark || section.navigation) {
      const firstRow = barLines[0]
      const x = EDGE + (firstRow[0].timeSignature ? barInsets(firstRow, rowGeometry(firstRow).lineBottom)[0].before : 0)
      const height = Math.max(24, config.spacing.headerHeight * 0.84) + 6
      lines.push({
        y, height, sectionId: section.id,
        elements: [{ type: "section-header", x, width: config.containerWidth - x - EDGE,
          sectionId: section.id, text: section.name, rehearsalMark: section.rehearsalMark, navigation: section.navigation?.type }],
      })
      y += height
    }

    for (const row of barLines) {
      const { hasRhythm, chordY, rhythmY, signatureY, lyricsY, lineBottom } = rowGeometry(row)
      const insets = barInsets(row, lineBottom)
      let width = available(insets) / row.length
      let scale = 1
      if (row.length === 1 && placeContents(row[0], width, hasRhythm, insets[0].inline).overflow > 0) {
        let low = Math.max(0, width)
        let fit = Math.max(low * 2, 1)
        while (placeContents(row[0], fit, hasRhythm, insets[0].inline).overflow > 0) fit *= 2
        while (fit - low > 1) {
          const mid = (fit + low) / 2
          if (placeContents(row[0], mid, hasRhythm, insets[0].inline).overflow > 0) low = mid
          else fit = mid
        }
        width = fit
        const signatureSpace = insets[0].before + insets[0].inline
        scale = (config.containerWidth - EDGE * 2) / (width + signatureSpace)
      }
      const height = lineBottom * scale + SYSTEM_GAP
      const screenX = (x: number) => EDGE + (x - EDGE) * scale
      let x = EDGE
      const elements = row.map((bar, index): LayoutBar => {
        const { before, inline: inlineWidth, keyX } = insets[index]
        x += before
        const barX = x
        x += width + inlineWidth
        const { chords, events, left, lyricX } = placeContents(bar, width, hasRhythm, inlineWidth)
        const eventMap = new Map(events.map((item) => [item.event.slot.id, item]))
        const beatWidth = (width - 2 * (left - inlineWidth)) / Math.max(1, bar.measure.beats.length)
        const beats = bar.measure.beats.map((beat, bi): LayoutBeat => ({
          x: 0, width: beatWidth, beatId: beat.id, division: beat.division,
          slots: beat.slots.map((slot, si): LayoutSlot => {
            const slotWidth = beatWidth / beat.slots.length
            const slotX = left + bi * beatWidth + si * slotWidth
            const placed = eventMap.get(slot.id)
            const engraved = bar.rhythm?.get(slot.id)
            const shaped = bar.shapes.get(slot.id)
            const chordX = chords.get(slot.id) ?? slotX
            entries.push({ rect: { x: screenX(barX + slotX), y, width: slotWidth * scale, height },
              target: { sectionId: section.id, measureId: bar.measure.id, beatId: beat.id, slotId: slot.id } })
            return {
              x: slotX, width: slotWidth, slotId: slot.id,
              chord: shaped?.chord && { text: shaped.chord.text, displayText: shaped.chord.text, x: chordX, y: chordY, compact: shaped.chord },
              nashville: shaped?.number && { text: shaped.number.text, x: chordX,
                y: display === "both" ? chordY - (shaped.chord?.ascent ?? size * 0.72) - shaped.number.descent - 3 : chordY,
                primary: display === "nashville", compact: shaped.number },
              slash: placed || engraved?.covered ? {
                ...slot.slash, rhythm: engraved, x: placed?.x ?? slotX, y: rhythmY ?? 0, compactX: placed?.x,
              } : undefined,
            }
          }),
        }))
        return {
          type: "bar", x: barX, width: width + inlineWidth, sectionId: section.id, measureId: bar.measure.id,
          beats, startBarline: bar.measure.barlineStart, endBarline: bar.measure.barlineEnd, wholeRest: bar.measure.wholeRest,
          timeSignature: bar.timeSignature, showClef: bar.showClef,
          ...(bar.keyName !== undefined && { keyName: bar.keyName }),
          ...(bar.previousKey !== undefined && (index === 0
            ? { openingSignature: { x: keyX, previousKey: bar.previousKey, timeX: keyX + bar.signatureWidth + bar.timeWidth / 2 } }
            : { keyChange: { x: keyX, previousKey: bar.previousKey }, inlineTimeX: keyX + bar.signatureWidth + bar.timeWidth / 2 })),
          compact: { rhythmY, signatureY, signatureWidth: bar.signatureWidth, timeWidth: bar.timeWidth,
            bottom: lineBottom, events, tuplets: bar.tuplets, lyric: bar.lyrics ? { text: bar.lyrics, x: lyricX, y: lyricsY, font: lyricFont } : undefined },
        }
      })
      if (scale === 1) contentWidth = Math.max(contentWidth, x + EDGE)
      lines.push({ y, height, sectionId: section.id, elements, compactRhythmY: rhythmY,
        ...(scale < 1 && { transform: { scale, originX: EDGE } }) })
      y += height
    }
  }
  connectSlashTies(lines)
  return { lines, totalHeight: y + EDGE, positionMap: { entries }, compact: true, contentWidth }
}
