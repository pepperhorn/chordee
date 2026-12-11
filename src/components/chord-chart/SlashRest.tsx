import { useSmuflFont } from "@/lib/glyphs/useGlyphMetrics"
import { STAFF_SPACE_PX, STAVE_HEIGHT, type SmuflGlyphName } from "@/lib/glyphs/registry"
import { rhythmGlyph } from "@/lib/layout/rhythmGlyphs"

export function SlashRest({ x, y, glyph }: { x: number; y: number; glyph: SmuflGlyphName }) {
  const font = useSmuflFont()
  const metrics = rhythmGlyph(font, glyph, STAVE_HEIGHT)
  const long = glyph === "restHalf" || glyph === "restWhole"
  const baseline = glyph === "restWhole" ? y - STAFF_SPACE_PX : y
  return (
    <g pointerEvents="none">
      {long && (
        <line x1={x - metrics.width / 2 - 2} x2={x + metrics.width / 2 + 2}
          y1={baseline} y2={baseline} stroke="currentColor" />
      )}
      <text className="slot-rest-symbol" x={x + metrics.offsetX} y={baseline}
        fontSize={STAVE_HEIGHT} fontFamily={`${font}, Petaluma, Bravura, serif`} fill="currentColor">
        {metrics.char}
      </text>
    </g>
  )
}
