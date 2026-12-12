import { useMemo } from "react"
import { RELATIVE_SIZE_SCALE, buildFontStrings } from "../../lib/fonts"
import { resolveMetricsPx, smuflFontFor } from "../../lib/glyphs/registry"
import { COMPACT_SIZE_MIN, useChartStore, type CompactSize, type EditorUIState } from "../../lib/store"
import { COMPACT_SIGNATURE_SCALE } from "../../lib/layout/compact"
import { DEFAULT_FONT_SIZES, DEFAULT_SPACING } from "../../lib/layout/constants"
import { computeLayout } from "../../lib/layout/engine"
import { useLayoutFontsReady } from "../../lib/layout/fontReady"
import type { LayoutConfig, LayoutResult } from "../../lib/layout/types"
import type { ChordChart } from "../../lib/schema"

type CompactConfig = LayoutConfig & { compact: NonNullable<LayoutConfig["compact"]> & { chordSize: number } }

export function computeSizedCompactLayout(chart: ChordChart, config: CompactConfig, preference: CompactSize): LayoutResult {
  const layoutAt = (scale: number) => computeLayout(chart, {
    ...config, compact: { ...config.compact, chordSize: config.compact.chordSize * scale },
  })
  if (preference !== "auto") return layoutAt(preference)

  const targets = chart.sections.map(({ id, measures }) => ({ id, rows: Math.ceil(measures.length / 4) }))
  const fits = ({ lines }: LayoutResult) => {
    const counts = new Map<string, number>()
    for (const { elements, transform } of lines) {
      const first = elements[0]
      if (first?.type !== "bar") continue
      if (transform) return false
      counts.set(first.sectionId, (counts.get(first.sectionId) ?? 0) + 1)
    }
    return targets.every(({ id, rows }) => (counts.get(id) ?? 0) === rows)
  }
  const full = layoutAt(1)
  if (fits(full)) return full

  let low = COMPACT_SIZE_MIN
  let high = 1
  let best = layoutAt(low)
  if (!fits(best)) return best
  for (let probe = 0; probe < 6; probe++) {
    const scale = (low + high) / 2
    const layout = layoutAt(scale)
    if (fits(layout)) {
      low = scale
      best = layout
    } else {
      high = scale
    }
  }
  return best
}

export function compactLayoutConfig(
  meta: Pick<ChordChart["meta"], "key" | "notationDisplay">,
  { fontConfig, glyphOverrides, compactChordStyle, compactLyrics }: Pick<EditorUIState, "fontConfig" | "glyphOverrides" | "compactChordStyle" | "compactLyrics">,
  width: number,
): CompactConfig {
  const scale = (field: "clefSize" | "chordSize" | "lyricSize" | "timeSignatureSize" | "rehearsalSize" | "barlineSize") =>
    RELATIVE_SIZE_SCALE[fontConfig[field]] * RELATIVE_SIZE_SCALE[fontConfig.globalScale]
  const musicFont = smuflFontFor(fontConfig.clef)
  const metrics = resolveMetricsPx(musicFont, glyphOverrides)
  return {
    containerWidth: width,
    fonts: buildFontStrings(fontConfig, DEFAULT_FONT_SIZES),
    spacing: { ...DEFAULT_SPACING, headerHeight: 25 * scale("rehearsalSize") },
    justification: "equal",
    measuresPerLine: 4,
    clefDisplay: "start",
    notationDisplay: meta.notationDisplay,
    chartKey: meta.key,
    compact: {
      chordStyle: compactChordStyle, lyrics: compactLyrics, musicFont, glyphMetrics: metrics,
      chordFont: fontConfig.chord,
      chordSize: Math.round(Math.round(metrics.chordFontSize * scale("chordSize")) * 1.6),
      clefScale: scale("clefSize"),
      barlineScale: scale("barlineSize"),
      barlineFont: fontConfig.barline,
      timeFont: `700 ${metrics.timeSigFontSize * scale("timeSignatureSize") * COMPACT_SIGNATURE_SCALE}px ${fontConfig.timeSignature}, serif`,
      lyricFont: `${Math.round(11 * scale("lyricSize"))}px ${fontConfig.lyric}, sans-serif`,
    },
  }
}

export function useCompactLayout(width: number, active: boolean) {
  const chart = useChartStore((s) => s.chart)
  const fontConfig = useChartStore((s) => s.ui.fontConfig)
  const glyphOverrides = useChartStore((s) => s.ui.glyphOverrides)
  const chordStyle = useChartStore((s) => s.ui.compactChordStyle)
  const lyrics = useChartStore((s) => s.ui.compactLyrics)
  const preference = useChartStore((s) => s.ui.compactSize)
  const { key, notationDisplay } = chart.meta
  const config = useMemo(() => compactLayoutConfig({ key, notationDisplay }, {
    fontConfig, glyphOverrides, compactChordStyle: chordStyle, compactLyrics: lyrics,
  }, width), [width, fontConfig, glyphOverrides, notationDisplay, key, chordStyle, lyrics])
  const options = config.compact
  const signatureFonts = chart.meta.showKeySignature &&
    chart.sections.some(({ measures }) => measures.some(({ keySignature }) => keySignature !== undefined))
    ? [`16px ${options.barlineFont}, Petaluma, Bravura, serif`] : []
  const fontKey = JSON.stringify([
    `${options.chordSize}px ${options.chordFont}, serif`, `16px ${options.musicFont}`,
    `16px ${options.musicFont}Text`, "16px PetalumaText", options.timeFont, options.lyricFont, "16px Poppins, sans-serif",
    ...signatureFonts,
  ])
  const ready = useLayoutFontsReady(fontKey)
  return useMemo(() => active && width > 0 && ready
    ? computeSizedCompactLayout(chart, config, preference) : null,
  [width, active, chart, config, preference, ready])
}
