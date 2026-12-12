import type { ChordInk } from "../chordCompact"
import { layoutWithLines, measureNaturalWidth, prepareWithSegments, type PreparedTextWithSegments } from "@chenglou/pretext"
import { measureRichInlineStats, prepareRichInline, type RichInlineItem } from "@chenglou/pretext/rich-inline"
import { bassFontSize, slashFontSize, splitSlashChord, stackSlashRuns } from "./slashChord"
import { DEFAULT_SPACING } from "./constants"
import type { LayoutConfig } from "./types"

export function slashChordFont(config: LayoutConfig): string {
  if (config.screenInkFonts) return config.screenInkFonts.chord
  const font = `${config.fonts.chord}, serif`
  if (config.print) return font
  // Fixed Full layout supplies the default font size and a scaled chord row.
  const scale = config.spacing.lineHeight / DEFAULT_SPACING.lineHeight
  return font.replace(/^[\d.]+(?=px )/, (size) => String(Math.round(Number(size) * scale)))
}

export function measureSlashChord(text: string, font: string) {
  const parts = splitSlashChord(text)
  if (!parts) return
  const [, px, family] = /^([\d.]+)px (.+)$/.exec(font) ?? []
  if (!family) return
  const size = Number(px)
  const run = (text: string, font: string) => ({
    text, font, x: 0, y: 0, ...measurementCache.measureInk(text, font),
  })
  const { upper, bass } = parts
  const runs = stackSlashRuns(
    [run(upper, font)],
    run("/", `${slashFontSize(size)}px ${family}`),
    [run(bass, `${bassFontSize(size)}px ${family}`)],
    size,
  )
  const left = Math.min(...runs.map((run) => run.x + run.left))
  const right = Math.max(...runs.map((run) => run.x + run.right))
  return {
    runs,
    left,
    width: right - left,
    ascent: Math.max(...runs.map((run) => run.ascent - run.y)),
  }
}

export class MeasurementCache {
  private widths = new Map<string, number>()
  private context: CanvasRenderingContext2D | undefined
  private ink = new Map<string, ChordInk>()
  private richWidths = new Map<string, number>()
  private lyrics = new Map<string, PreparedTextWithSegments>()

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

  wrapLyric(text: string, font: string, width: number, lineHeight: number): string[] {
    const key = `${font}|||${text}`
    let prepared = this.lyrics.get(key)
    if (!prepared) {
      prepared = prepareWithSegments(text, font, { whiteSpace: "pre-wrap" })
      if (this.lyrics.size >= 128) this.lyrics.delete(this.lyrics.keys().next().value!)
      this.lyrics.set(key, prepared)
    }
    return layoutWithLines(prepared, width, lineHeight).lines.map(({ text }) => text)
  }

  clear(): void {
    this.ink.clear()
    this.widths.clear()
    this.richWidths.clear()
    this.lyrics.clear()
  }

  get size(): number {
    return this.widths.size + this.richWidths.size + this.ink.size + this.lyrics.size
  }
}

export const measurementCache = new MeasurementCache()

export function measureRich(items: RichInlineItem[]): number {
  return measurementCache.measureRich(items)
}
