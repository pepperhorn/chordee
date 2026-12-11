import type { ChordChart, Section, Measure, Beat, BeatSlot } from "../schema"
import { formatChord } from "../utils"
import { chordToNashville, formatNashville } from "../nashville"
import { measureRich, measurementCache } from "./cache"
import { barsFit, exactBarRows, packBalancedBars, rowWidth, scaleToFit } from "./barPacking"
import { distributeWithMinimums, justifyLine } from "./justify"
import { printTextMeasurer } from "./printWidths"
import { engravingRhythm } from "../slashRhythm"
import { computeCompactLayout } from "./compact"
import { addOptionalRows } from "./optionalRow"
import { connectSlashTies } from "./slashTies"
import { keyRegions, signatureAccidentals } from "../keyRegions"
import { inlineSignatureX, openingSignatureGap } from "./signatureSpacing"
import {
  DIVISION_MULTIPLIERS,
  MIN_BEAT_WIDTH,
  getMeasureBarlineWidths,
} from "./constants"
import type {
  LayoutConfig,
  LayoutResult,
  LayoutLine,
  LayoutBar,
  LayoutBeat,
  LayoutSlot,
  LayoutSectionHeader,
  PositionEntry,
} from "./types"

// ── Step 1: Collect unique strings ─────────────────────────────────────

function collectUniqueStrings(chart: ChordChart, key: string): {
  chords: Set<string>
  lyrics: Set<string>
  nashvilles: Set<string>
} {
  const chords = new Set<string>()
  const lyrics = new Set<string>()
  const nashvilles = new Set<string>()

  for (const section of chart.sections) {
    for (const measure of section.measures) {
      for (const beat of measure.beats) {
        if (beat.lyrics) lyrics.add(beat.lyrics)
        for (const slot of beat.slots) {
          if (slot.noChord) chords.add("N.C.")
          if (slot.chord) {
            chords.add(formatChord(slot.chord))
            // Pre-measure derived Nashville text, in case display switches.
            const derived = chordToNashville(slot.chord, key)
            nashvilles.add(formatNashville(derived))
          }
          if (slot.nashvilleChord) {
            nashvilles.add(formatNashville(slot.nashvilleChord))
          }
        }
      }
    }
  }

  return { chords, lyrics, nashvilles }
}

// ── Step 2: Measure all strings ────────────────────────────────────────

function measureStrings(
  strings: Set<string>,
  font: string,
  measure: (text: string, font: string) => number = (text, font) => measurementCache.measureText(text, font),
): Map<string, number> {
  const widths = new Map<string, number>()
  for (const text of strings) {
    widths.set(text, measure(text, font))
  }
  return widths
}

// ── Step 3: Compute beat width ─────────────────────────────────────────

// Tightest a beat can get before its CONTENT (chord text / lyric) would
// collide. Below this, line-breaking must not pack another bar onto the line.
// Empty beats (slash-only) can be far tighter than the comfortable display
// width, which is what lets more bars share a line when the chords are short.
const MIN_CONTENT_BEAT_WIDTH = 12

function computeBeatWidth(
  beat: Beat,
  chordWidths: Map<string, number>,
  lyricWidths: Map<string, number>,
  config: LayoutConfig
): { natural: number; min: number } {
  const { beatPaddingX } = config.spacing
  const multiplier = DIVISION_MULTIPLIERS[beat.division] ?? 1.0
  const comfortable = MIN_BEAT_WIDTH * multiplier

  // Sum the width needed for all slots — each slot needs space for whatever
  // text is rendered in the chord row. In "nashville" mode the chord row is
  // replaced by the Nashville number; in other modes it's the chord symbol.
  let naturalChordWidth = 0
  let minSlotWidth = MIN_CONTENT_BEAT_WIDTH
  for (const slot of beat.slots) {
    let text = ""
    if (config.notationDisplay === "nashville") {
      if (slot.nashvilleChord) {
        text = formatNashville(slot.nashvilleChord)
      } else if (slot.chord) {
        text = formatNashville(chordToNashville(slot.chord, config.chartKey))
      }
    } else {
      if (slot.chord) text = formatChord(slot.chord)
      else if (slot.nashvilleChord) text = formatNashville(slot.nashvilleChord)
    }
    const w = chordWidths.get(slot.noChord ? "N.C." : text) ?? 0
    // Comfortable: at least the slash-friendly minimum. Min: just enough that
    // the chord text doesn't touch (or a tight floor for empty/slash beats).
    naturalChordWidth += Math.max(w + beatPaddingX, comfortable / beat.slots.length)
    minSlotWidth = Math.max(minSlotWidth, w + beatPaddingX)
  }

  let lyricWidth = 0
  if (beat.lyrics) {
    lyricWidth = lyricWidths.get(beat.lyrics) ?? 0
  }

  return {
    natural: Math.max(
      naturalChordWidth + beatPaddingX,
      lyricWidth + beatPaddingX * 2,
      comfortable
    ),
    min: Math.max(
      minSlotWidth * beat.slots.length,
      lyricWidth + beatPaddingX,
      MIN_CONTENT_BEAT_WIDTH
    ),
  }
}

// ── Step 4: Compute bar width ──────────────────────────────────────────

interface BarInfo {
  sectionId: string
  section: Section
  measureId: string
  measure: Measure
  meter: Section["timeSignature"]
  beatWidths: number[]
  minBeatWidths?: number[]
  screenTimeWidth?: number
  naturalWidth: number
  /** Tightest width before chord text / lyrics collide — used for line breaking. */
  minWidth: number
  timeSignature?: LayoutBar["timeSignature"]
  key?: {
    name: string
    count: number
    width: number
    clefWidth: number
    gap: number
    timeWidth: number
    change?: { previousKey: string; x: number; width: number }
  }
  print?: {
    timeSignature?: LayoutBar["timeSignature"]
    timeWidth: number
  }
}

function computeBarWidths(
  chart: ChordChart,
  chordWidths: Map<string, number>,
  lyricWidths: Map<string, number>,
  config: LayoutConfig
): BarInfo[] {
  const bars: BarInfo[] = []
  const { barPaddingX } = config.spacing

  for (const section of chart.sections) {
    let meter = section.timeSignature
    for (const measure of section.measures) {
      meter = measure.timeSignature ?? meter
      const beats = measure.beats.map((beat) =>
        computeBeatWidth(beat, chordWidths, lyricWidths, config)
      )
      const beatWidths = beats.map((b) => b.natural)
      const totalBeatWidth = beatWidths.reduce((sum, w) => sum + w, 0)
      const totalMinBeat = beats.reduce((sum, b) => sum + b.min, 0)
      const { start: startBarlineW, end: endBarlineW } = getMeasureBarlineWidths(measure)
      const naturalWidth = totalBeatWidth + startBarlineW + endBarlineW + barPaddingX * 2
      const minWidth = totalMinBeat + startBarlineW + endBarlineW + barPaddingX * 2

      bars.push({
        sectionId: section.id,
        section,
        measureId: measure.id,
        measure,
        meter,
        beatWidths,
        minBeatWidths: beats.map((beat) => beat.min),
        naturalWidth,
        minWidth,
      })
    }
  }

  return bars
}

function computePrintBars(chart: ChordChart, config: LayoutConfig, print: NonNullable<LayoutConfig["print"]>): BarInfo[] {
  const textWidth = printTextMeasurer()
  const bars: BarInfo[] = []
  let previousMeter = ""
  for (const section of chart.sections) {
    let meter = section.timeSignature
    for (const [i, measure] of section.measures.entries()) {
      meter = measure.timeSignature ?? meter
      const meterKey = `${meter.beats}/${meter.beatUnit}`
      const override = i === 0 ? section.showTimeSignature : "auto"
      const showMeter = override === "always" || (override !== "never" && meterKey !== previousMeter)
      previousMeter = meterKey
      const timeWidth = showMeter
        ? Math.max(textWidth(String(meter.beats), print.timeSignature), textWidth(String(meter.beatUnit), print.timeSignature)) + 8
        : 0
      const beatWidths = measure.beats.map((beat) => {
        // The renderer gives every subdivision in one beat the same width.
        const slotWidth = Math.max(12, ...beat.slots.map((slot) => {
          const nashville = config.notationDisplay === "chords" ? "" : getSlotNashvilleText(slot, config.chartKey)
          const chord = config.notationDisplay === "nashville" ? "" : getSlotChordText(slot)
          const chordWidth = textWidth(chord, `${config.fonts.chord}, serif`)
          const numberWidth = config.notationDisplay === "chords" ? 0
            : textWidth(nashville || (slot.noChord && config.notationDisplay === "nashville" ? "N.C." : ""), print.nashville)
          return Math.max(chordWidth, numberWidth) + 4
        }))
        return Math.max(slotWidth * beat.slots.length,
          print.showLyrics ? textWidth(beat.lyrics ?? "", config.fonts.lyric) + 8 : 0,
          print.showDynamics ? textWidth(beat.dynamics ?? "", config.fonts.dynamic) + 4 : 0)
      })
      const { start, end } = getMeasureBarlineWidths(measure)
      const width = beatWidths.reduce((sum, beat) => sum + beat, 0) + start + end + config.spacing.barPaddingX * 2
      bars.push({
        sectionId: section.id, section, measureId: measure.id, measure, meter, beatWidths,
        minWidth: width, naturalWidth: width, print: { timeSignature: showMeter ? meter : undefined, timeWidth },
      })
    }
  }
  return bars
}

function prepareSignatures(chart: ChordChart, bars: BarInfo[], config: LayoutConfig) {
  const regions = chart.meta.showKeySignature ? keyRegions(chart) : undefined
  const { clef, showClef } = chart.meta
  const metrics = config.signatureMetrics
  const clefWidth = showClef && clef !== "none" ? metrics?.clefSize ?? 32 : 0
  const accidentalAdvance = metrics?.accidentalAdvance ?? 11.2
  const signatureWidth = (count: number) => count * accidentalAdvance + 8
  let previousMeter = ""
  let previousSection = ""
  for (const bar of bars) {
    const { meter } = bar
    const meterKey = `${meter.beats}/${meter.beatUnit}`
    const override = bar.sectionId !== previousSection ? bar.section.showTimeSignature : "auto"
    bar.timeSignature = bar.print ? bar.print.timeSignature
      : override === "always" || (override !== "never" && meterKey !== previousMeter) ? meter : undefined
    previousMeter = meterKey
    previousSection = bar.sectionId

    const timeWidth = bar.print?.timeWidth ?? (bar.timeSignature
      ? Math.ceil(Math.max(
          measurementCache.measureText(String(meter.beats), metrics?.timeFont ?? "700 28px PetalumaScript, serif"),
          measurementCache.measureText(String(meter.beatUnit), metrics?.timeFont ?? "700 28px PetalumaScript, serif"),
        )) + 8 : 0)
    if (!bar.print) bar.screenTimeWidth = timeWidth
    const region = regions?.get(bar.measure)
    if (!region) continue
    const count = signatureAccidentals(region.key, clef, region.previousKey).length
    const barline = [bar.measure, config.spacing.staveHeight, metrics?.barlineScale, metrics?.barlineFont] as const
    const width = signatureWidth(count)
    const gap = openingSignatureGap(...barline)
    bar.key = { name: region.key, count, width, clefWidth, gap, timeWidth }
    if (count && region.previousKey !== undefined) {
      const { start } = getMeasureBarlineWidths(bar.measure)
      const x = inlineSignatureX(...barline)
      bar.key.change = { previousKey: region.previousKey, x, width: x - start + width }
    }
  }
}

function openingStub(bar: BarInfo, showClef: boolean) {
  const { key } = bar
  if (!key || (!showClef && !key.change)) return undefined
  const clefWidth = showClef ? key.clefWidth : 0
  const keyWidth = key.count || clefWidth ? key.width + clefWidth : 0
  return { keyWidth, gap: keyWidth || key.timeWidth ? key.gap : 0, timeWidth: key.timeWidth,
    previousKey: key.change?.previousKey }
}

function openingWidth(bar: BarInfo, show: boolean, config: LayoutConfig) {
  const stub = openingStub(bar, show)
  return stub ? stub.keyWidth + stub.gap : show ? config.spacing.clefKeySigWidth : 0
}

function inlineWidth(bar: BarInfo) {
  return bar.key?.change ? bar.key.change.width + bar.key.timeWidth : 0
}

function beforeBarTimeWidth(bar: BarInfo, first: boolean, showOpeningClef: boolean) {
  if (first) return openingStub(bar, showOpeningClef)?.timeWidth ?? bar.print?.timeWidth ?? 0
  return bar.key?.change ? 0 : bar.print?.timeWidth ?? 0
}

function reservedSignatureWidth(bar: BarInfo, first: boolean, showOpeningClef: boolean) {
  return beforeBarTimeWidth(bar, first, showOpeningClef) + (first ? 0 : inlineWidth(bar))
}

function printBarsWidth(bars: BarInfo[], equal: boolean, showOpeningClef: boolean) {
  const widths = bars.map((bar) => bar.minWidth)
  const barWidth = equal ? Math.max(...widths) * bars.length : widths.reduce((sum, width) => sum + width, 0)
  return bars.reduce((sum, bar, i) => sum + reservedSignatureWidth(bar, i === 0, showOpeningClef), barWidth)
}

function printEdgeInset(measure: Measure, edge: "start" | "end", config: LayoutConfig) {
  // Large repeat glyphs paint beyond their barline anchor.
  const width = getMeasureBarlineWidths(measure)[edge]
  return config.spacing.chartPaddingX + Math.max(0, width * config.print!.barlineScale - 1)
}

function breakPrintLines(bars: BarInfo[], config: LayoutConfig): BarInfo[][] {
  const limit = config.measuresPerLine === "auto" ? 4 : Math.min(config.measuresPerLine, 6)
  const lines: BarInfo[][] = []
  for (let start = 0; start < bars.length;) {
    const newSection = start === 0 || bars[start - 1].sectionId !== bars[start].sectionId
    const showOpeningClef = lineShowsClef(lines.length, newSection, config.clefDisplay)
    const clefWidth = openingWidth(bars[start], showOpeningClef, config)
    const available = config.containerWidth - printEdgeInset(bars[start].measure, "start", config) - clefWidth
    let end = start + 1
    while (end < bars.length && end - start < limit && bars[end].sectionId === bars[start].sectionId) {
      if (!config.print?.allowScaling) {
        const row = bars.slice(start, end + 1)
        const equalWidth = config.justification === "equal" ? Math.max(...row.map((bar) => bar.minWidth)) : undefined
        const widths = row.map((bar, i) => (equalWidth ?? bar.minWidth) +
          reservedSignatureWidth(bar, i === 0, showOpeningClef))
        const right = printEdgeInset(bars[end].measure, "end", config)
        if (!barsFit(widths, available - right)) break
      }
      end++
    }
    lines.push(bars.slice(start, end))
    start = end
  }
  return lines
}

// ── Step 5: Line breaking ──────────────────────────────────────────────

function lineShowsClef(
  lineIndex: number,
  isNewSection: boolean,
  clefDisplay: LayoutConfig["clefDisplay"]
): boolean {
  if (clefDisplay === "eachLine") return true
  if (clefDisplay === "section") return isNewSection
  /* "start" */ return lineIndex === 0
}

function screenSignature(bar: BarInfo, first: boolean, showClef: boolean, config: LayoutConfig) {
  const timeWidth = bar.screenTimeWidth ?? 0
  if (first) {
    const stub = openingStub(bar, showClef)
    if (stub) return { stub, before: stub.timeWidth, inline: 0, timeX: undefined }
    const gap = timeWidth ? openingSignatureGap(
      bar.measure, config.spacing.staveHeight, config.signatureMetrics?.barlineScale, config.signatureMetrics?.barlineFont,
    ) : 0
    const keyWidth = openingWidth(bar, showClef, config)
    const before = Math.max(0, timeWidth + gap - config.spacing.chartPaddingX)
    // Use the existing margin before moving the first bar. If a standalone
    // meter already fits at its usual anchor, keep its original position.
    const opening = timeWidth && (keyWidth || before || 24 + timeWidth / 2 > config.spacing.chartPaddingX)
      ? { keyWidth, timeWidth, gap, previousKey: undefined }
      : undefined
    return { stub: opening, before, inline: 0, timeX: undefined }
  }
  if (bar.key?.change) {
    return { stub: undefined, before: 0, inline: inlineWidth(bar), timeX: bar.key.change.x + bar.key.width + timeWidth / 2 }
  }
  if (!timeWidth) return { stub: undefined, before: 0, inline: 0, timeX: undefined }
  const x = inlineSignatureX(
    bar.measure, config.spacing.staveHeight, config.signatureMetrics?.barlineScale, config.signatureMetrics?.barlineFont,
  )
  return { stub: undefined, before: 0, inline: x - getMeasureBarlineWidths(bar.measure).start + timeWidth, timeX: x + timeWidth / 2 }
}

function screenRowBoxes(row: BarInfo[], showClef: boolean, config: LayoutConfig) {
  const equalWidth = config.justification === "equal" ? Math.max(...row.map((bar) => bar.minWidth)) : undefined
  const { chartPaddingX } = config.spacing
  return [
    chartPaddingX + openingWidth(row[0], showClef, config),
    ...row.map((bar, i) => {
      const { before, inline } = screenSignature(bar, i === 0, showClef, config)
      return (equalWidth ?? bar.minWidth) + before + inline
    }),
    chartPaddingX,
  ]
}

function breakIntoLines(bars: BarInfo[], config: LayoutConfig) {
  const sections: BarInfo[][] = []
  for (const bar of bars) {
    const section = sections.at(-1)
    if (section?.[0].sectionId === bar.sectionId) section.push(bar)
    else sections.push([bar])
  }

  const lines: BarInfo[][] = []
  let requiredWidth = config.containerWidth
  for (const section of sections) {
    const showsClef = (first: boolean) =>
      lineShowsClef(lines.length === 0 && first ? 0 : 1, first, config.clefDisplay)
    const rows = config.measuresPerLine === "auto"
      ? packBalancedBars(section, (row, first) =>
          barsFit(screenRowBoxes(row, showsClef(first), config), config.containerWidth))
      : exactBarRows(section, config.measuresPerLine)
    if (config.measuresPerLine !== "auto") {
      for (const [i, row] of rows.entries()) {
        requiredWidth = Math.max(requiredWidth, rowWidth(screenRowBoxes(row, showsClef(i === 0), config)))
      }
    }
    lines.push(...rows)
  }
  return { lines, requiredWidth }
}

// ── Step 6-7: Generate positioned layout ───────────────────────────────

function getSlotChordText(slot: BeatSlot): string {
  if (slot.noChord) return "N.C."
  if (slot.chord) return formatChord(slot.chord)
  if (slot.nashvilleChord) return formatNashville(slot.nashvilleChord)
  return ""
}

function getSlotNashvilleText(slot: BeatSlot, key: string): string {
  if (slot.noChord) return ""
  if (slot.nashvilleChord) return formatNashville(slot.nashvilleChord)
  if (slot.chord) return formatNashville(chordToNashville(slot.chord, key))
  return ""
}

function buildLayoutResult(
  barLines: BarInfo[][],
  config: LayoutConfig
): LayoutResult {
  const { chartPaddingX, chartPaddingY, barGap, barPaddingX, headerHeight, staveHeight, lineHeight, lyricLineHeight } = config.spacing

  const lines: LayoutLine[] = []
  const positionEntries: PositionEntry[] = []
  let y = chartPaddingY

  let lastSectionId = ""
  let isFirstLine = true

  for (const barLine of barLines) {
    if (barLine.length === 0) continue

    const sectionId = barLine[0].sectionId
    const isNewSection = sectionId !== lastSectionId

    // Determine if clef should show on this line based on clefDisplay setting
    const shouldShowClef = lineShowsClef(isFirstLine ? 0 : 1, isNewSection, config.clefDisplay)
    const screen = config.print ? undefined : barLine.map((bar, i) => screenSignature(bar, i === 0, shouldShowClef, config))
    const stub = config.print ? openingStub(barLine[0], shouldShowClef) : screen?.[0].stub
    const clefKeySigWidth = openingWidth(barLine[0], shouldShowClef, config)

    // Per-line margin: only reserve clef space when clef is shown
    const leftInset = config.print ? printEdgeInset(barLine[0].measure, "start", config) : chartPaddingX
    const rightInset = config.print ? printEdgeInset(barLine[barLine.length - 1].measure, "end", config) : chartPaddingX
    const leftMargin = leftInset + clefKeySigWidth
    const regularWidth = config.containerWidth - leftMargin - rightInset
    const availableWidth = config.print
      ? Math.max(regularWidth, printBarsWidth(barLine, config.justification === "equal", shouldShowClef))
      : regularWidth

    const firstBarInset = screen?.[0].before ?? 0

    // Section header when section changes
    if (sectionId !== lastSectionId) {
      const section = barLine[0].section
      const headerLine: LayoutLine = {
        y,
        height: headerHeight + Math.round(lineHeight / 2) + 4,
        sectionId,
        elements: [
          {
            type: "section-header" as const,
            x: config.print ? chartPaddingX : leftMargin + firstBarInset,
            width: config.print ? config.containerWidth - chartPaddingX * 2 : availableWidth - firstBarInset,
            text: section.name,
            rehearsalMark: section.rehearsalMark,
            sectionId,
            timeSignature: `${section.timeSignature.beats}/${section.timeSignature.beatUnit}`,
            navigation: section.navigation?.type,
          } satisfies LayoutSectionHeader,
        ],
      }
      lines.push(headerLine)
      y += headerLine.height
      lastSectionId = sectionId
    }

    // Justify bars in this line
    const signatures = screen
      ? rowWidth(screen.map(({ before, inline }) => before + inline))
      : barLine.reduce((sum, bar, i) => sum + reservedSignatureWidth(bar, i === 0, shouldShowClef), 0)
    const barArea = availableWidth - signatures
    let justified = justifyLine(
      barLine.map((bar, i) => ({ index: i, naturalWidth: bar.naturalWidth })),
      barArea,
      config.justification
    )

    // Keep the legacy compression for an oversized Auto bar.
    const useMinimums = screen && (config.measuresPerLine !== "auto" ||
      barLine.length > 1 || barLine[0].minWidth <= barArea)
    if (useMinimums) {
      const widths = distributeWithMinimums(justified.map(({ width }) => width), barLine.map(({ minWidth }) => minWidth), barArea)
      let x = 0
      justified = widths.map((width, index) => {
        const bar = { index, x, width }
        x += width
        return bar
      })
    }

    // Determine whether this line has any chord-bearing slot (for Nashville above row)
    let lineHasChords = false
    for (const bar of barLine) {
      for (const beat of bar.measure.beats) {
        for (const slot of beat.slots) {
          if (slot.chord || slot.nashvilleChord || slot.noChord) {
            lineHasChords = true
            break
          }
        }
        if (lineHasChords) break
      }
      if (lineHasChords) break
    }

    const display = config.notationDisplay
    const nashvilleRowHeight = 14
    const nashvilleAbove = display === "both" && lineHasChords
    if (nashvilleAbove) {
      // Push the line down to leave room for a Nashville row above the chord
      y += nashvilleRowHeight
    }

    const lineHeight_ = staveHeight + lineHeight + lyricLineHeight + 8 +
      (nashvilleAbove ? nashvilleRowHeight : 0)
    const elements: LayoutBar[] = []

    let isFirstBarInLine = true
    let signatureOffset = 0
    for (const jBar of justified) {
      const bar = barLine[jBar.index]
      const change = isFirstBarInLine ? undefined : bar.key?.change
      const sig = screen?.[jBar.index]
      const extraWidth = sig?.inline ?? (isFirstBarInLine ? 0 : inlineWidth(bar))
      signatureOffset += sig?.before ?? beforeBarTimeWidth(bar, isFirstBarInLine, shouldShowClef)
      const barX = leftMargin + jBar.x + signatureOffset
      signatureOffset += extraWidth

      // Distribute beat widths proportionally within justified bar width
      const totalNaturalBeat = bar.beatWidths.reduce((s, w) => s + w, 0)
      const innerWidth = jBar.width - barPaddingX * 2
      const { start: startBarlineW, end: endBarlineW } = getMeasureBarlineWidths(bar.measure)
      const beatAreaWidth = innerWidth - startBarlineW - endBarlineW

      const preferred = bar.beatWidths.map((width) => totalNaturalBeat > 0
        ? (width / totalNaturalBeat) * beatAreaWidth : beatAreaWidth / bar.measure.beats.length)
      const beatWidths = useMinimums && bar.minBeatWidths
        ? distributeWithMinimums(preferred, bar.minBeatWidths, beatAreaWidth) : preferred

      let beatX = barPaddingX + startBarlineW + extraWidth
      const layoutBeats: LayoutBeat[] = []
      const rhythm = engravingRhythm(bar.measure, bar.meter)

      for (let bi = 0; bi < bar.measure.beats.length; bi++) {
        const beat = bar.measure.beats[bi]
        const beatWidth = beatWidths[bi]

        // Distribute slot widths evenly within beat
        const slotWidth = beatWidth / beat.slots.length
        const layoutSlots: LayoutSlot[] = beat.slots.map((slot, si) => {
          const slotX = si * slotWidth
          const chordText = getSlotChordText(slot)
          const nashvilleText = display !== "chords"
            ? getSlotNashvilleText(slot, config.chartKey)
            : ""

          const entry: PositionEntry = {
            rect: {
              x: barX + beatX + slotX,
              y,
              width: slotWidth,
              height: lineHeight_,
            },
            target: {
              sectionId: bar.sectionId,
              measureId: bar.measureId,
              beatId: beat.id,
              slotId: slot.id,
            },
          }
          positionEntries.push(entry)

          let chordOut: LayoutSlot["chord"]
          let nashvilleOut: LayoutSlot["nashville"]

          if (display === "nashville") {
            // Nashville replaces the chord row
            if (nashvilleText || slot.noChord) {
              nashvilleOut = {
                text: nashvilleText || (slot.noChord ? "N.C." : ""),
                x: slotX + 4,
                y: 0,
                primary: true,
              }
            }
          } else {
            if (chordText) {
              chordOut = {
                text: chordText,
                displayText: chordText,
                x: slotX + 4,
                y: 0,
              }
            }
            if (display === "both" && nashvilleText) {
              nashvilleOut = {
                text: nashvilleText,
                x: slotX + 4,
                y: -nashvilleRowHeight,
                primary: false,
              }
            }
          }

          return {
            x: slotX,
            width: slotWidth,
            slotId: slot.id,
            chord: chordOut,
            nashville: nashvilleOut,
            slash: {
              x: slotX + slotWidth / 2 - 4,
              y: lineHeight + 4,
              articulation: slot.slash.articulation,
              tied: slot.slash.tied,
              rest: slot.slash.rest,
              stem: slot.slash.stem,
              stemDirection: slot.slash.stemDirection,
              rhythm: rhythm?.get(slot.id),
            },
          }
        })

        layoutBeats.push({
          x: beatX,
          width: beatWidth,
          beatId: beat.id,
          slots: layoutSlots,
          division: beat.division,
          dynamic: beat.dynamics,
          lyric: beat.lyrics
            ? {
                text: beat.lyrics,
                x: beatX + 4,
                width: beatWidth - 8,
                y: lineHeight + staveHeight + 4,
              }
            : undefined,
        })

        beatX += beatWidth
      }

      elements.push({
        type: "bar",
        x: barX,
        width: jBar.width + extraWidth,
        measureId: bar.measureId,
        sectionId: bar.sectionId,
        beats: layoutBeats,
        startBarline: bar.measure.barlineStart,
        endBarline: bar.measure.barlineEnd,
        wholeRest: bar.measure.wholeRest,
        ...(bar.print && {
          printClefKeySigWidth: isFirstBarInLine && shouldShowClef ? clefKeySigWidth : 0,
          printTimeSignatureWidth: bar.print.timeWidth,
        }),
        timeSignature: bar.timeSignature,
        showClef: isFirstBarInLine && shouldShowClef,
        ...(bar.key && { keyName: bar.key.name }),
        ...(isFirstBarInLine && stub && {
          openingSignature: {
            x: stub.keyWidth ? -(stub.keyWidth + stub.timeWidth + stub.gap) : undefined,
            previousKey: stub.previousKey,
            timeX: stub.timeWidth ? -stub.gap - stub.timeWidth / 2 : undefined,
          },
        }),
        ...(!change && sig?.timeX !== undefined && { inlineTimeX: sig.timeX }),
        ...(change && bar.key && {
          keyChange: { x: change.x, previousKey: change.previousKey },
          inlineTimeX: sig?.timeX ?? startBarlineW + extraWidth - bar.key.timeWidth / 2,
        }),
      })
      isFirstBarInLine = false
    }

    lines.push({
      y,
      height: lineHeight_,
      sectionId,
      elements,
    })

    y += lineHeight_ + barGap * 2
    isFirstLine = false
  }

  connectSlashTies(lines)
  return {
    lines,
    totalHeight: y + chartPaddingY,
    positionMap: { entries: positionEntries },
  }
}

// ── Public API ─────────────────────────────────────────────────────────

export function computeLayout(
  chart: ChordChart,
  config: LayoutConfig
): LayoutResult {
  const layout = computePrimaryLayout(chart, config)
  if (!chart.sections.some(({ measures }) => measures.some(({ beats }) =>
    beats.some(({ slots }) => slots.some(({ optional }) => optional))))) return layout
  return addOptionalRows(layout, chart, config)
}

function computePrimaryLayout(
  chart: ChordChart,
  config: LayoutConfig
): LayoutResult {
  if (config.print) {
    const bars = computePrintBars(chart, config, config.print)
    prepareSignatures(chart, bars, config)
    return buildLayoutResult(breakPrintLines(bars, config), config)
  }

  if (config.compact) return computeCompactLayout(chart, config, getSlotChordText, getSlotNashvilleText)

  // Step 1: Collect unique strings
  const { chords, lyrics, nashvilles } = collectUniqueStrings(chart, config.chartKey)

  // Step 2: Measure all strings (Nashville sits in the chord row when display is
  // "nashville"; in "both" it sits above at smaller size — we still pre-measure
  // so width budgeting accounts for it.)
  const chordWidths = measureStrings(chords, config.fonts.chord, (text, font) =>
    measureRich([{ text, font }]))
  const lyricWidths = measureStrings(lyrics, config.fonts.lyric)
  if (config.notationDisplay === "nashville") {
    // When Nashville replaces the chord row, treat Nashville texts as the
    // chords for width budgeting.
    for (const n of nashvilles) {
      if (!chordWidths.has(n)) {
        chordWidths.set(n, measurementCache.measureText(n, config.fonts.chord))
      }
    }
  }

  // Step 3-4: Compute bar widths
  const bars = computeBarWidths(chart, chordWidths, lyricWidths, config)
  prepareSignatures(chart, bars, config)

  // Step 5: Line breaking
  const { lines, requiredWidth } = breakIntoLines(bars, config)
  if (requiredWidth <= config.containerWidth) return buildLayoutResult(lines, config)

  const scale = scaleToFit(config.containerWidth, requiredWidth)
  return {
    ...buildLayoutResult(lines, { ...config, containerWidth: requiredWidth }),
    contentWidth: requiredWidth,
    scale,
  }
}
