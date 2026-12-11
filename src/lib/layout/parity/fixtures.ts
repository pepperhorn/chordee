import { buildFontStrings, DEFAULT_FONT_CONFIG } from "../../fonts"
import { defaultMetrics, DEFAULT_SMUFL_FONT } from "../../glyphs/registry"
import { estimateClefKeySigWidth } from "../../keySignature"
import { SAMPLE_CHART } from "../../sampleChart"
import type { ChordChart } from "../../schema"
import { createBeat, createEmptyChart } from "../../utils"
import { DEFAULT_FONT_SIZES, DEFAULT_SPACING } from "../constants"
import { printClefWidth } from "../printWidths"
import type { LayoutConfig } from "../types"

export function tieFixture({ receiverRest = false, missingReceiver = false } = {}) {
  const chart = createEmptyChart()
  const section = chart.sections[0]
  const [one, two] = section.measures
  section.measures = missingReceiver ? [one] : [one, two]
  one.beats[0] = createBeat("whole")
  one.beats[0].slots[0].slash.tied = true
  two.beats[0].slots[0].slash.rest = receiverRest
  return { chart, one, two }
}

function denseFixture(notationDisplay: ChordChart["meta"]["notationDisplay"]) {
  const chart = createEmptyChart()
  chart.meta.notationDisplay = notationDisplay
  const [one, two, three, four] = chart.sections[0].measures
  one.barlineStart = "repeatStart"
  two.barlineEnd = "repeatEnd"
  three.timeSignature = { beats: 3, beatUnit: 4 }
  three.beats.pop()
  four.wholeRest = true
  one.beats[0] = createBeat("eighth")
  one.beats[0].slots[0].chord = { root: "Bb", quality: "dom7", extensions: ["b9", "#11"], bass: "Ab" }
  one.beats[0].slots[1].chord = { root: "Eb", quality: "minmaj7" }
  one.beats[1].lyrics = "When the evening falls"
  two.beats[0].lyrics = "Autumn leaves"
  two.beats[0].dynamics = "mf"
  two.beats[0].slots[0].nashvilleChord = { degree: "b7", quality: "aug7", extensions: ["#9"] }
  three.beats[0].slots[0].chord = { root: "G", quality: "6" }
  return chart
}

export function layoutFixtures(): Record<string, ChordChart> {
  return {
    sample: SAMPLE_CHART,
    empty: createEmptyChart(),
    tie: tieFixture().chart,
    "tie-to-rest": tieFixture({ receiverRest: true }).chart,
    "tie-without-receiver": tieFixture({ missingReceiver: true }).chart,
    "dense-chords": denseFixture("chords"),
    "dense-both": denseFixture("both"),
    "dense-nashville": denseFixture("nashville"),
  }
}

export function whitespaceFixture(): ChordChart {
  const chart = createEmptyChart()
  const [lead, trail, double, spaces] = chart.sections[0].measures
  lead.beats[0].lyrics = " love"
  trail.beats[0].lyrics = "love "
  double.beats[0].lyrics = "la  la"
  spaces.beats[0].lyrics = "   "
  return chart
}

export function layoutConfig(chart: ChordChart, containerWidth: number, print = false, allowScaling = false): LayoutConfig {
  const { clef, clefDisplay, key, notationDisplay, showClef, showKeySignature } = chart.meta
  const metrics = defaultMetrics(DEFAULT_SMUFL_FONT)
  const clefPx = metrics.clefFontSize
  const keyAndClef = print && (showClef || showKeySignature)
    ? printClefWidth(clef, showKeySignature ? key : "C", clefPx, metrics.accidentalFontRatio, !!showClef)
    : showClef
      ? estimateClefKeySigWidth(key, clef, clefPx)
      : showKeySignature ? Math.max(0, estimateClefKeySigWidth(key, clef, clefPx) - clefPx) : 0
  const narrow = containerWidth < 600
  return {
    containerWidth,
    measuresPerLine: allowScaling ? chart.meta.measuresPerLine : "auto",
    fonts: buildFontStrings(DEFAULT_FONT_CONFIG, print
      ? { ...DEFAULT_FONT_SIZES, chord: metrics.chordFontSize, lyric: 13, dynamic: 12 }
      : DEFAULT_FONT_SIZES),
    chartKey: key, notationDisplay, clefDisplay, justification: allowScaling ? "equal" : "proportional",
    spacing: {
      ...DEFAULT_SPACING,
      chartPaddingX: print ? 10 : narrow ? 12 : 40,
      chartPaddingY: narrow ? 16 : 40,
      barPaddingX: print || narrow ? 6 : 12,
      beatPaddingX: narrow ? 6 : 8,
      barGap: 8,
      headerHeight: 42,
      sectionGap: 36,
      clefKeySigWidth: keyAndClef,
    },
    print: print ? {
      allowScaling, showLyrics: true, showDynamics: true, barlineScale: 1,
      nashville: notationDisplay === "both" ? "500 14px sans-serif" : "600 22px sans-serif",
      timeSignature: `700 ${metrics.timeSigFontSize}px PetalumaScript, serif`,
    } : undefined,
  }
}
