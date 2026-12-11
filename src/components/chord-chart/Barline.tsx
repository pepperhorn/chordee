import type * as React from "react"
import { useFontConfigField, useEffectiveScale } from "@/lib/fontConfigContext"
import type { Barline as BarlineType } from "@/lib/schema"
import { BARLINE_GLYPHS, barlineFontSize } from "@/lib/layout/constants"

export const BARLINE_CYCLE: BarlineType[] = [
  "single",
  "double",
  "repeatStart",
  "repeatEnd",
  "final",
]

export function nextBarlineStyle(current: string): BarlineType {
  const idx = BARLINE_CYCLE.indexOf(current as BarlineType)
  return BARLINE_CYCLE[(idx + 1) % BARLINE_CYCLE.length] ?? "single"
}

interface BarlineProps {
  style: string
  x: number
  height: number
  yOffset?: number
  /** When provided, the barline becomes tappable. The click event is forwarded
   *  so callers can anchor a popover to the barline's screen position. */
  onCycle?: (e: React.MouseEvent<SVGElement>) => void
}

export function Barline({ style, x, height, yOffset, onCycle }: BarlineProps) {
  const y = yOffset ?? 30
  const barlineFont = useFontConfigField("barline")
  const barlineColor = useFontConfigField("barlineColor")
  const scale = useEffectiveScale("barlineSize")

  // Base font size keyed off the staff height so glyphs align with the
  // five-line staff metric used elsewhere. Repeat signs get a small bump
  // so the bullet dots are visually punchy.
  const fontSize = barlineFontSize(style, height, scale)
  const glyph = BARLINE_GLYPHS[style] ?? BARLINE_GLYPHS.single

  // SMuFL barline glyphs have their alphabetic baseline at the south staff
  // line and extend upward by ~1em (= 4 staff spaces = staff height). With
  // the default alphabetic baseline, placing y at "staff midline + fontSize/2"
  // puts the glyph's visual center exactly on the staff midline, which is
  // where the slash noteheads sit. This stays correct regardless of the
  // size multiplier.
  const visualCenterY = y + height / 2
  const baselineY = visualCenterY + fontSize / 2

  return (
    <g
      className={`barline barline--${style}`}
      data-style={style}
      style={{ cursor: onCycle ? "pointer" : undefined }}
      onClick={(e) => {
        if (!onCycle) return
        e.stopPropagation()
        onCycle(e)
      }}
    >
      {/* Wider transparent hit area so the user can tap easily */}
      {onCycle && (
        <rect
          className="barline-hit-area"
          x={x - 10}
          y={y - 6}
          width={20}
          height={height + 12}
          fill="transparent"
          pointerEvents="all"
        />
      )}
      <text
        className="barline-glyph"
        x={x}
        y={baselineY}
        textAnchor="middle"
        fontSize={fontSize}
        fontFamily={`${barlineFont}, Petaluma, Bravura, serif`}
        fill={barlineColor ?? "currentColor"}
        pointerEvents="none"
      >
        {glyph}
      </text>
    </g>
  )
}
