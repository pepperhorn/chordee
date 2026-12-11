import { useMemo } from "react"
import { RELATIVE_SIZE_SCALE, buildFontStrings } from "@/lib/fonts"
import { resolveMetricsPx, smuflFontFor } from "@/lib/glyphs/registry"
import { useChartStore } from "@/lib/store"
import { COMPACT_SIGNATURE_SCALE } from "@/lib/layout/compact"
import { DEFAULT_FONT_SIZES, DEFAULT_SPACING } from "@/lib/layout/constants"
import { computeLayout } from "@/lib/layout/engine"
import { useLayoutFontsReady } from "@/lib/layout/fontReady"
import type { LayoutConfig } from "@/lib/layout/types"

export function useCompactLayout(width: number, active: boolean) {
  const chart = useChartStore((s) => s.chart)
  const fontConfig = useChartStore((s) => s.ui.fontConfig)
  const glyphOverrides = useChartStore((s) => s.ui.glyphOverrides)
  const chordStyle = useChartStore((s) => s.ui.compactChordStyle)
  const lyrics = useChartStore((s) => s.ui.compactLyrics)
  const config = useMemo((): LayoutConfig => {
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
      notationDisplay: chart.meta.notationDisplay,
      chartKey: chart.meta.key,
      compact: {
        chordStyle, lyrics, musicFont, glyphMetrics: metrics,
        chordFont: fontConfig.chord,
        chordSize: Math.round(Math.round(metrics.chordFontSize * scale("chordSize")) * 1.6),
        clefScale: scale("clefSize"),
        barlineScale: scale("barlineSize"),
        barlineFont: fontConfig.barline,
        timeFont: `700 ${metrics.timeSigFontSize * scale("timeSignatureSize") * COMPACT_SIGNATURE_SCALE}px ${fontConfig.timeSignature}, serif`,
        lyricFont: `${Math.round(11 * scale("lyricSize"))}px ${fontConfig.lyric}, sans-serif`,
      },
    }
  }, [width, fontConfig, glyphOverrides, chart.meta.notationDisplay, chart.meta.key, chordStyle, lyrics])
  const options = config.compact!
  const signatureFonts = chart.meta.showKeySignature &&
    chart.sections.some(({ measures }) => measures.some(({ keySignature }) => keySignature !== undefined))
    ? [`16px ${options.barlineFont}, Petaluma, Bravura, serif`] : []
  const fontKey = JSON.stringify([
    `${options.chordSize}px ${options.chordFont}, serif`, `16px ${options.musicFont}`,
    `16px ${options.musicFont}Text`, "16px PetalumaText", options.timeFont, options.lyricFont, "16px Poppins, sans-serif",
    ...signatureFonts,
  ])
  const ready = useLayoutFontsReady(fontKey)
  return useMemo(() => active && width > 0 && ready ? computeLayout(chart, config) : null, [width, active, chart, config, ready])
}
