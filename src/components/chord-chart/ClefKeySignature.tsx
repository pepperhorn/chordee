import { useFontConfigField, useEffectiveScale } from "@/lib/fontConfigContext"
import {
  CLEF_GLYPHS,
  ACCIDENTAL_GLYPHS,
} from "@/lib/keySignature"
import { signatureAccidentals } from "@/lib/keyRegions"
import { useGlyphMetrics } from "@/lib/glyphs/useGlyphMetrics"
import type { Clef } from "@/lib/schema"

interface ClefKeySignatureProps {
  clef: Clef
  keyName: string
  x: number
  y: number
  staffHeight: number
  showClef: boolean
  showKeySig: boolean
  previousKey?: string
}

const STAFF_LINES = 5

export function ClefKeySignature({
  clef,
  keyName,
  x,
  y,
  staffHeight,
  showClef,
  showKeySig,
  previousKey,
}: ClefKeySignatureProps) {
  const clefFont = useFontConfigField("clef")
  const clefColor = useFontConfigField("clefColor")
  const scale = useEffectiveScale("clefSize")
  const metrics = useGlyphMetrics()

  if (!showClef && !showKeySig) return null

  const fontSize = Math.round(metrics.clefFontSize * scale)
  const lineSpacing = staffHeight / (STAFF_LINES - 1)
  const accFontSize = Math.round(fontSize * metrics.accidentalFontRatio)

  const glyph = CLEF_GLYPHS[clef]
  const accidentals = showKeySig
    ? signatureAccidentals(keyName, clef, previousKey)
    : []

  // Clef reference line position
  const clefRefY = glyph
    ? ((STAFF_LINES - 1) - glyph.yOffset / 2) * lineSpacing
    : 0

  // X positions depend on whether clef is shown
  const clefWidth = showClef && glyph ? fontSize * 1.0 : 0
  const accStartX = clefWidth
  const accSpacing = accFontSize * 0.7
  const totalWidth = accStartX + accidentals.length * accSpacing + 8

  return (
    <g
      className="clef-key-signature"
      data-clef={clef}
      data-key={keyName}
      data-previous-key={previousKey}
      transform={`translate(${x}, ${y})`}
    >
      {/* 5-line staff segment */}
      <g className="clef-staff-lines">
        {Array.from({ length: STAFF_LINES }, (_, i) => (
          <line
            key={i}
            className="clef-staff-line"
            x1={-4}
            y1={i * lineSpacing}
            x2={totalWidth}
            y2={i * lineSpacing}
            stroke="currentColor"
            strokeWidth={metrics.staffLineThickness}
            opacity={0.3}
          />
        ))}
      </g>

      {/* Clef glyph */}
      {showClef && glyph && (
        <text
          className="clef-glyph"
          x={0}
          y={clefRefY}
          fontSize={fontSize}
          fontFamily={`${clefFont}, Petaluma, Bravura, serif`}
          fill={clefColor ?? "currentColor"}
        >
          {glyph.char}
        </text>
      )}

      {/* Key signature accidentals */}
      {accidentals.map((acc, i) => {
        const staffY = ((STAFF_LINES - 1) - acc.position / 2) * lineSpacing
        const accX = accStartX + i * accSpacing

        return (
          <text
            key={i}
            className={`key-sig-accidental key-sig-accidental--${acc.type}`}
            x={accX}
            y={staffY}
            fontSize={accFontSize}
            fontFamily={`${clefFont}, Petaluma, Bravura, serif`}
            fill="currentColor"
          >
            {ACCIDENTAL_GLYPHS[acc.type]}
          </text>
        )
      })}
    </g>
  )
}
