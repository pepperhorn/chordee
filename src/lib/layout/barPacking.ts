import {
  layoutNextRichInlineLineRange, measureRichInlineStats, prepareRichInline, walkRichInlineLineRanges,
  type PreparedRichInline, type RichInlineBox,
} from "@chenglou/pretext/rich-inline"

const runs = new Map<string, PreparedRichInline>()

function prepareBars(widths: number[]): PreparedRichInline {
  const key = widths.join(",")
  const cached = runs.get(key)
  if (cached) return cached
  const boxes: RichInlineBox[] = widths.map((width) => ({ width }))
  const prepared = prepareRichInline(boxes)
  // Keep prepared boxes across resize, without keeping every edited chart's widths.
  if (runs.size >= 128) runs.delete(runs.keys().next().value!)
  runs.set(key, prepared)
  return prepared
}

export function barsFit(widths: number[], available: number): boolean {
  const line = layoutNextRichInlineLineRange(prepareBars(widths), available)
  if (!line) return widths.length === 0
  // Preserve Print's oversized-single-bar behaviour. Pretext also tolerates
  // subpixel overflow; a multi-bar row must fit the actual budget.
  return line.fragments.length === widths.length && (widths.length === 1 || line.width <= available)
}

export function rowWidth(widths: number[]): number {
  return measureRichInlineStats(prepareBars(widths), Infinity).maxLineWidth
}

export function exactBarRows<T>(bars: T[], count: number): T[][] {
  const rows: T[][] = []
  // Equal unit boxes encode the explicit count, independent of physical width.
  walkRichInlineLineRanges(prepareBars(bars.map(() => 1)), count, ({ fragments }) => {
    rows.push(fragments.map(({ itemIndex }) => bars[itemIndex]))
  })
  return rows
}

export function scaleToFit(containerWidth: number, requiredWidth: number): number {
  return requiredWidth > containerWidth ? containerWidth / requiredWidth : 1
}

/** Find a whole-section partition. Trying a row locally can strand a single
 * bar at the end, or commit to a fallback that doesn't itself fit. */
export function packBalancedBars<T>(
  bars: T[],
  fits: (row: T[], first: boolean) => boolean,
  { avoidGrowingRows = false } = {},
): T[][] {
  const target = 4
  const best: { count: number; cost: number[] }[][] = []
  best[bars.length] = Array.from({ length: target + 1 }, () => ({ count: 0, cost: [0, 0, 0, 0] }))
  for (let start = bars.length - 1; start >= 0; start--) {
    const counts: number[] = []
    for (let count = Math.min(target, bars.length - start); count > 0; count--) {
      if (count === 1 || fits(bars.slice(start, start + count), start === 0)) counts.push(count)
    }
    best[start] = Array.from({ length: target + 1 }, (_, previous) => {
      let winner: { count: number; cost: number[] } | undefined
      for (const count of counts) {
        const [singles, rises, rows, spread] = best[start + count][count].cost
        // Compact prefers to stay at its fallback count once a row tightens.
        // More even sizes break ties between partitions with the same row count.
        const cost = [
          singles + Number(count === 1),
          rises + Number(avoidGrowingRows && count > previous),
          rows + 1,
          spread + count ** 2,
        ]
        const prior = winner?.cost
        const difference = prior ? cost.findIndex((value, i) => value !== prior[i]) : -1
        if (!prior || (difference >= 0 && cost[difference] < prior[difference])) {
          winner = { count, cost }
        }
      }
      return winner!
    })
  }

  const rows: T[][] = []
  for (let start = 0, previous = target; start < bars.length;) {
    const { count } = best[start][previous]
    rows.push(bars.slice(start, start + count))
    start += count
    previous = count
  }
  return rows
}
