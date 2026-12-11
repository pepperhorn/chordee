import { useFontConfigField } from "@/lib/fontConfigContext"
import type { LayoutLine } from "@/lib/layout/types"
import { useChartStore } from "@/lib/store"

export function OptionalChordRow({ row, interactive }: {
  row: NonNullable<LayoutLine["optionalRow"]>
  interactive: boolean
}) {
  const color = useFontConfigField("chordColor")
  const setSelection = useChartStore((state) => state.setSelection)
  return (
    <g className="optional-chord-row" fill={color ?? "currentColor"}>
      {row.items.map(({ target, text, groupId, x, y, tier, width, ascent, descent, scaleX, glyphs }) => (
        <g key={target.slotId} className="optional-chord" data-slot-id={target.slotId}
          data-group-id={groupId} data-chord={text} data-optional-tier={tier} aria-label={`Optional chord ${text}`}
          transform={`translate(${x}, ${y}) scale(${scaleX}, 1)`}>
          {interactive && <rect className="optional-chord-hit" x={0} y={-ascent - 2} width={width}
            height={ascent + descent + 4} fill="transparent" pointerEvents="all" cursor="pointer"
            onClick={() => setSelection({ type: "slot", ...target })} />}
          {glyphs.map(({ text: glyph, font, x: left, y, part }, index) => (
            <text key={index} data-optional-part={part} x={left} y={y} style={{ font }}
              opacity={0.82} pointerEvents="none">{glyph}</text>
          ))}
        </g>
      ))}
    </g>
  )
}
