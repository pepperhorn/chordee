import { layoutNextRichInlineLineRange, prepareRichInline, type PreparedRichInline } from "@chenglou/pretext/rich-inline"

const runs = new Map<string, PreparedRichInline>()

function prepareBars(widths: number[]): PreparedRichInline {
  const key = widths.join(",")
  const cached = runs.get(key)
  if (cached) return cached
  const prepared = prepareRichInline(widths.map((width) => ({ width })))
  // Keep prepared boxes across resize, without keeping every edited chart's widths.
  if (runs.size >= 128) runs.delete(runs.keys().next().value!)
  runs.set(key, prepared)
  return prepared
}

function fittingCount(bars: PreparedRichInline, width: number, start = 0): number {
  const line = layoutNextRichInlineLineRange(bars, width, { itemIndex: start, segmentIndex: 0, graphemeIndex: 0 })
  if (!line) return 0
  const count = line.fragments.length
  // Pretext tolerates a subpixel overflow. Bar packing uses a strict limit.
  return count > 1 && line.width > width ? count - 1 : count
}

export function uniformBarsPerLine(widths: number[], ceiling: number, available: number, gap: number): number {
  let chosen = Math.max(1, Math.min(ceiling, widths.length))
  if (chosen === 1) return chosen

  // Charge a gap per box, and grant one gap back at the line edge.
  const bars = prepareBars(widths.map((width) => width + gap))
  for (let start = 0; chosen > 1 && start + chosen <= widths.length; start++) {
    chosen = Math.min(chosen, fittingCount(bars, available + gap, start))
  }
  return Math.max(1, chosen)
}

export function barsFit(widths: number[], available: number): boolean {
  return fittingCount(prepareBars(widths), available) === widths.length
}
