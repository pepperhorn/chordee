export interface JustifyInput {
  index: number
  naturalWidth: number
}

export interface JustifyOutput {
  index: number
  x: number
  width: number
}

export function justifyLine(
  bars: JustifyInput[],
  lineWidth: number,
  strategy: "proportional" | "equal"
): JustifyOutput[] {
  if (bars.length === 0) return []

  const totalNatural = bars.reduce((sum, b) => sum + b.naturalWidth, 0)

  if (strategy === "equal") {
    const equalWidth = lineWidth / bars.length
    return bars.map((bar, i) => ({
      index: bar.index,
      x: i * equalWidth,
      width: equalWidth,
    }))
  }

  // Proportional: distribute extra space proportional to natural width
  const extraSpace = lineWidth - totalNatural
  let x = 0
  return bars.map((bar) => {
    const share =
      totalNatural > 0
        ? (bar.naturalWidth / totalNatural) * extraSpace
        : extraSpace / bars.length
    const width = bar.naturalWidth + share
    const result = { index: bar.index, x, width }
    x += width
    return result
  })
}

/** Keep normal justification where it fits. At narrow widths use available
 * slack to preserve the measured minimum of every bar or beat. */
export function distributeWithMinimums(preferred: number[], minimum: number[], width: number): number[] {
  if (preferred.every((size, i) => size >= minimum[i])) return preferred
  const slack = Math.max(0, width - minimum.reduce((sum, size) => sum + size, 0))
  const weights = preferred.map((size, i) => Math.max(0, size - minimum[i]))
  const total = weights.reduce((sum, weight) => sum + weight, 0)
  return minimum.map((size, i) => size + (total ? slack * weights[i] / total : slack / minimum.length))
}
