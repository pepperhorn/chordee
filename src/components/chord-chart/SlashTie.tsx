import { useEffectiveScale } from "@/lib/fontConfigContext"
import { useGlyphMetrics, useSmuflFont } from "@/lib/glyphs/useGlyphMetrics"
import { COMPACT_RHYTHM_SCALE } from "@/lib/layout/compactRhythm"
import { getStaveMetrics } from "@/lib/layout/constants"
import type { LayoutTie } from "@/lib/layout/types"
import { beamLevels } from "./BeamedSlashGroup"
import { LONG_SLASH_SIZE, PLAIN_SLASH_WIDTH, longSlashGlyph, rhythmGlyph } from "@/lib/layout/rhythmGlyphs"

export function SlashTies({ ties, compactY }: { ties: LayoutTie[]; compactY?: number }) {
  const { beamedY } = getStaveMetrics(useEffectiveScale("chordSize"))
  const metrics = useGlyphMetrics()
  const font = useSmuflFont()
  const halfWidth = (end: LayoutTie["from"]) => {
    if (typeof end === "number") return 0
    const glyph = longSlashGlyph(end.division)
    const width = glyph ? rhythmGlyph(font, glyph, LONG_SLASH_SIZE).width
      : beamLevels(end.division) ? metrics.slashNoteheadWidth : PLAIN_SLASH_WIDTH
    return (width / 2 + 2) * (compactY === undefined ? 1 : COMPACT_RHYTHM_SCALE)
  }
  return (
    <g className="slash-ties" pointerEvents="none">
      {ties.map(({ kind, from, to }, index) => {
        const start = typeof from === "number" ? from : from.x
        const end = typeof to === "number" ? to : to.x
        const maxInset = (end - start) / 3
        if (maxInset <= 0) return null
        const x1 = start + Math.min(halfWidth(from), maxInset)
        const x2 = end - Math.min(halfWidth(to), maxInset)
        const y = (compactY ?? beamedY) + 6
        const endDepth = 4
        const left = kind === "in" ? y + endDepth : y
        const right = kind === "out" ? y + endDepth : y
        const lift = Math.min(10, (x2 - x1) / 3)
        const c1 = x1 + (x2 - x1) / 3
        const c2 = x2 - (x2 - x1) / 3
        return (
          <path key={index} className="slash-tie-arc" data-tie-segment={kind}
            d={`M${x1},${left} C${c1},${kind === "in" ? left : y + lift} ${c2},${kind === "out" ? right : y + lift} ${x2},${right}`}
            fill="none" stroke="currentColor" strokeWidth={metrics.tieEndpointThickness} />
        )
      })}
    </g>
  )
}
