import { measurementCache } from "./cache"
import { BARLINE_GLYPHS, barlineFontSize, getMeasureBarlineWidths } from "./constants"
import type { Measure } from "../schema"

export function inlineSignatureX(measure: Measure, height: number, scale = 1, font = "Petaluma") {
  const { start } = getMeasureBarlineWidths(measure)
  const style = measure.barlineStart
  const size = barlineFontSize(style, height, scale)
  const ink = measurementCache.measureInk(BARLINE_GLYPHS[style], `${size}px ${font}, Petaluma, Bravura, serif`)
  // The SVG centers the repeat glyph on the barline anchor.
  return Math.max(start, Math.max(ink.advance, ink.right) - ink.advance / 2) + 4
}
