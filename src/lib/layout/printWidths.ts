import { getKeySignatureAccidentals } from "../keySignature"
import type { Clef } from "../schema"

export function printClefWidth(clef: Clef, key: string, size: number, accidentalRatio: number, showClef: boolean) {
  const accidentals = getKeySignatureAccidentals(key, clef)
  return (showClef && clef !== "none" ? size : 0) + accidentals.length * Math.round(size * accidentalRatio) * 0.7 + 8
}

/** Measure after the print fonts have loaded, without reusing the editor's
 * advance-width cache (which can contain fallback fonts). */
export function printTextMeasurer() {
  const ctx = document.createElement("canvas").getContext("2d")!
  const widths = new Map<string, number>()
  return (text: string, font: string) => {
    if (!text) return 0
    const key = `${font}\n${text}`
    const existing = widths.get(key)
    if (existing !== undefined) return existing
    ctx.font = font
    const m = ctx.measureText(text)
    const width = Math.max(m.width, m.width + 2 * m.actualBoundingBoxLeft, 2 * m.actualBoundingBoxRight - m.width)
    widths.set(key, width)
    return width
  }
}
