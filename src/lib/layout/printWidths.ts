import { getKeySignatureAccidentals } from "../keySignature"
import type { Clef } from "../schema"
import { measurementCache } from "./cache"

export function printClefWidth(clef: Clef, key: string, size: number, accidentalRatio: number, showClef: boolean) {
  const accidentals = getKeySignatureAccidentals(key, clef)
  return (showClef && clef !== "none" ? size : 0) + accidentals.length * Math.round(size * accidentalRatio) * 0.7 + 8
}

let inkContext: CanvasRenderingContext2D | undefined
const printWidths = new Map<string, number>()

export function clearPrintWidths(): void {
  printWidths.clear()
}

function measurePrintText(text: string, font: string): number {
  if (!text) return 0
  const key = `${font}|||${text}`
  const existing = printWidths.get(key)
  if (existing !== undefined) return existing

  const advance = measurementCache.measureText(text, font)
  // Pretext supplies advance; Canvas is only needed for ink outside it.
  const ctx = inkContext ??= document.createElement("canvas").getContext("2d")!
  ctx.font = font
  const { actualBoundingBoxLeft, actualBoundingBoxRight } = ctx.measureText(text)
  const width = Math.max(advance, advance + 2 * actualBoundingBoxLeft, 2 * actualBoundingBoxRight - advance)
  printWidths.set(key, width)
  return width
}

export function printTextMeasurer() {
  return measurePrintText
}
