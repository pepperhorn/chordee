import type { ChordInk } from "../chordCompact"
import { measureNaturalWidth, prepareWithSegments } from "@chenglou/pretext"
import { measureRichInlineStats, prepareRichInline, type RichInlineItem } from "@chenglou/pretext/rich-inline"

export class MeasurementCache {
  private widths = new Map<string, number>()
  private context: CanvasRenderingContext2D | undefined
  private ink = new Map<string, ChordInk>()
  private richWidths = new Map<string, number>()

  measureText(text: string, font: string): number {
    if (!text) return 0
    const key = `${font}|||${text}`
    const cached = this.widths.get(key)
    if (cached !== undefined) return cached

    const width = measureNaturalWidth(prepareWithSegments(text, font, { whiteSpace: "pre-wrap" }))
    this.widths.set(key, width)
    return width
  }

  measureRich(items: RichInlineItem[], scope = ""): number {
    const key = scope + JSON.stringify(items)
    const cached = this.richWidths.get(key)
    if (cached !== undefined) return cached

    const { maxLineWidth } = measureRichInlineStats(prepareRichInline(items, { whiteSpace: "pre-wrap" }), Infinity)
    this.richWidths.set(key, maxLineWidth)
    return maxLineWidth
  }

  measureInk(text: string, font: string): ChordInk {
    const key = `${font}|||${text}`
    const cached = this.ink.get(key)
    if (cached) return cached
    const context = this.context ??= document.createElement("canvas").getContext("2d")!
    context.font = font
    const bounds = context.measureText(text)
    const ink = {
      advance: this.measureText(text, font),
      left: -bounds.actualBoundingBoxLeft,
      right: bounds.actualBoundingBoxRight,
      ascent: bounds.actualBoundingBoxAscent,
      descent: bounds.actualBoundingBoxDescent,
    }
    if (this.ink.size >= 4096) this.ink.delete(this.ink.keys().next().value!)
    this.ink.set(key, ink)
    return ink
  }

  clear(): void {
    this.ink.clear()
    this.widths.clear()
    this.richWidths.clear()
  }

  get size(): number {
    return this.widths.size + this.richWidths.size + this.ink.size
  }
}

export const measurementCache = new MeasurementCache()

export function measureRich(items: RichInlineItem[]): number {
  return measurementCache.measureRich(items)
}
