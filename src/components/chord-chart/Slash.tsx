import { useGlyphMetrics, useSmuflFont } from "@/lib/glyphs/useGlyphMetrics"
import { LONG_SLASH_SIZE, longSlashGlyph, rhythmGlyph } from "@/lib/layout/rhythmGlyphs"
import type { EngravedDuration } from "@/lib/slashRhythm"

interface SlashProps {
  x: number
  y: number
  width: number
  height: number
  articulation?: string
  stem?: boolean
  fullStem?: boolean
  stemDirection?: "up" | "down"
  duration?: EngravedDuration
  compactMarcatoY?: number
}

export function Slash({
  x,
  y,
  width,
  height,
  articulation = "none",
  stem = true,
  fullStem = false,
  stemDirection = "up",
  duration,
  compactMarcatoY,
}: SlashProps) {
  const metrics = useGlyphMetrics()
  const font = useSmuflFont()
  const isUp = stemDirection === "up"
  const glyph = longSlashGlyph(duration ?? "")
  const head = glyph && rhythmGlyph(font, glyph, LONG_SLASH_SIZE)
  const centerX = width / 2
  const centerY = height / 2
  const stemX = centerX + (head ? head.width : width) / 2 * (isUp ? 1 : -1)
  const stemY = centerY + (head ? head.height : height) / 2 * (isUp ? -1 : 1)
  const stemLength = fullStem ? metrics.stemLength : metrics.stemLength / 2
  const articOffset = metrics.articulationOffset
  const strokeW = metrics.slashNoteheadThickness
  const stemW = metrics.stemThickness
  const marcatoY = compactMarcatoY ?? (isUp ? -14 : height + 14)
  const marcatoPeak = compactMarcatoY === undefined
    ? (isUp ? -18 : height + 18) : compactMarcatoY + (isUp ? -4 : 4)

  return (
    <g
      className={`slash-mark ${articulation !== "none" ? `slash-mark--${articulation}` : ""} slash-mark--stem-${stemDirection}`}
      data-articulation={articulation}
      data-stem-direction={stemDirection}
      transform={`translate(${x}, ${y})`}
    >
      {head ? (
        <text className="slash-notehead" x={centerX + head.offsetX} y={centerY + head.offsetY}
          fontSize={LONG_SLASH_SIZE} fontFamily={`${font}, Petaluma, Bravura, serif`} fill="currentColor">
          {head.char}
        </text>
      ) : (
        <line className="slash-notehead" x1={0} y1={height} x2={width} y2={0}
          stroke="currentColor" strokeWidth={strokeW} strokeLinecap="round" />
      )}

      {stem && (
        <line className="slash-stem" x1={stemX} x2={stemX} y1={stemY}
          y2={stemY + stemLength * (isUp ? -1 : 1)} stroke="currentColor" strokeWidth={stemW} />
      )}

      {/* Accent articulation */}
      {articulation === "accent" && (
        <path
          className="slash-articulation slash-articulation--accent"
          d={`M${width / 2 - 4},${isUp ? height + articOffset : -articOffset} L${width / 2},${isUp ? height + articOffset * 0.5 : -articOffset * 0.5} L${width / 2 + 4},${isUp ? height + articOffset : -articOffset}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={stemW}
        />
      )}

      {/* Staccato articulation */}
      {articulation === "staccato" && (
        <circle
          className="slash-articulation slash-articulation--staccato"
          cx={width / 2}
          cy={isUp ? height + articOffset : -articOffset}
          r={1.5}
          fill="currentColor"
        />
      )}

      {/* Marcato articulation */}
      {articulation === "marcato" && (
        <path
          className="slash-articulation slash-articulation--marcato"
          d={`M${width / 2 - 3},${marcatoY} L${width / 2},${marcatoPeak} L${width / 2 + 3},${marcatoY}`}
          strokeLinejoin={compactMarcatoY === undefined ? undefined : "round"}
          fill="none"
          stroke="currentColor"
          strokeWidth={stemW}
        />
      )}

      {/* Legato articulation */}
      {articulation === "legato" && (
        <line
          className="slash-articulation slash-articulation--legato"
          x1={width / 2 - 4}
          y1={isUp ? height + articOffset : -articOffset}
          x2={width / 2 + 4}
          y2={isUp ? height + articOffset : -articOffset}
          stroke="currentColor"
          strokeWidth={stemW}
        />
      )}
    </g>
  )
}
