import { measurementCache } from "./cache"
import { BARLINE_GLYPHS, barlineFontSize, getMeasureBarlineWidths } from "./constants"
import type { Measure } from "../schema"

function barlineInk(measure: Measure, height: number, scale: number, font: string) {
  const style = measure.barlineStart
  const size = barlineFontSize(style, height, scale)
  return measurementCache.measureInk(BARLINE_GLYPHS[style], `${size}px ${font}, Petaluma, Bravura, serif`)
}

export function openingSignatureGap(measure: Measure, height: number, scale = 1, font = "Petaluma") {
  const ink = barlineInk(measure, height, scale, font)
  return ink.advance / 2 - Math.min(0, ink.left) + 4
}

export function inlineSignatureX(measure: Measure, height: number, scale = 1, font = "Petaluma") {
  const { start } = getMeasureBarlineWidths(measure)
  const ink = barlineInk(measure, height, scale, font)
  // The SVG centers the repeat glyph on the barline anchor.
  return Math.max(start, Math.max(ink.advance, ink.right) - ink.advance / 2) + 4
}
