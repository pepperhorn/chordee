import { measureNaturalWidth, prepareWithSegments } from "@chenglou/pretext"
import { measureRichInlineStats, prepareRichInline, type RichInlineItem } from "@chenglou/pretext/rich-inline"

export class MeasurementCache {
  private widths = new Map<string, number>()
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

  measureRich(items: RichInlineItem[]): number {
    const key = JSON.stringify(items)
    const cached = this.richWidths.get(key)
    if (cached !== undefined) return cached

    const { maxLineWidth } = measureRichInlineStats(prepareRichInline(items, { whiteSpace: "pre-wrap" }), Infinity)
    this.richWidths.set(key, maxLineWidth)
    return maxLineWidth
  }

  clear(): void {
    this.widths.clear()
    this.richWidths.clear()
  }

  get size(): number {
    return this.widths.size + this.richWidths.size
  }
}

export const measurementCache = new MeasurementCache()

export function measureRich(items: RichInlineItem[]): number {
  return measurementCache.measureRich(items)
}
