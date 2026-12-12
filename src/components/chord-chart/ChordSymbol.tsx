import { useFontConfigField, useEffectiveScale } from "@/lib/fontConfigContext"
import { useGlyphMetrics } from "@/lib/glyphs/useGlyphMetrics"

interface ChordSymbolProps {
  text: string
  x: number
  y: number
  centered?: boolean
  transform?: string
}


export function ChordSymbol({ text, x, y, centered = false, transform }: ChordSymbolProps) {
  const chordFont = useFontConfigField("chord")
  const chordColor = useFontConfigField("chordColor")
  const scale = useEffectiveScale("chordSize")
  const metrics = useGlyphMetrics()
  const fontSize = Math.round(metrics.chordFontSize * scale)

  return (
    <text
      className="chord-symbol"
      data-chord={text}
      x={x}
      y={y}
      transform={transform}
      textAnchor={centered ? "middle" : "start"}
      fontSize={fontSize}
      fontFamily={`${chordFont}, serif`}
      fill={chordColor ?? "currentColor"}
    >
      {text}
    </text>
  )
}

export function CompactChordSymbol({ shape, x, y, nashville }: {
  shape: import("@/lib/chordCompact").CompactChordShape
  x: number
  y: number
  nashville?: boolean
}) {
  const color = useFontConfigField("chordColor")
  return (
    <g className={nashville ? "nashville-number-compact" : "chord-symbol chord-symbol-compact"}
      data-chord={shape.text} aria-label={shape.text} transform={`translate(${x}, ${y})`}
      fill={color ?? "currentColor"}>
      {shape.segments.map(({ font, role, text, x: dx, y: dy }, i) => (
        <text key={i} className={`chord-${role}-compact`} style={{ font }} x={dx} y={dy}>{text}</text>
      ))}
    </g>
  )
}
