import { prepareRichInline, walkRichInlineLineRanges } from "@chenglou/pretext/rich-inline"
import { describe, expect, it } from "vitest"
import { barsFit, packCompactBars, uniformBarsPerLine } from "./barPacking"

describe("Pretext bar packing", () => {
  it("breaks between boxes and puts an oversized bar on its own row", () => {
    const widths = [30, 30, 110, 30, 30]
    const lines: number[][] = []
    walkRichInlineLineRanges(prepareRichInline(widths.map((width) => ({ width }))), 60, (line) => {
      lines.push(line.fragments.map(({ itemIndex }) => itemIndex))
    })
    expect(lines).toEqual([[0, 1], [2], [3, 4]])
    expect(uniformBarsPerLine(widths, 4, 60, 0)).toBe(1)
  })

  it("matches the legacy section rule for all windows, including unaligned windows", () => {
    const widths = [40, 40, 65, 65, 40, 40]
    const legacy = (ceiling: number, available: number, gap: number) => {
      for (let count = Math.min(widths.length, ceiling); count > 1; count--) {
        const fits = widths.slice(count - 1).every((_, i) =>
          widths.slice(i, i + count).reduce((sum, width) => sum + width, 0) + gap * (count - 1) <= available)
        if (fits) return count
      }
      return 1
    }
    expect(uniformBarsPerLine(widths, 3, 149, 0)).toBe(2)
    for (const ceiling of [2, 3, 4, 6]) {
      for (const available of [0, 130, 149, 154, 180, 234, 350]) {
        for (const gap of [0, 4, 8]) {
          expect(uniformBarsPerLine(widths, ceiling, available, gap)).toBe(legacy(ceiling, available, gap))
        }
      }
    }
  })

  it("does not let Pretext's fit epsilon admit a bar past the print edge", () => {
    expect(barsFit([30, 30], 60)).toBe(true)
    expect(barsFit([30, 30], 59.999)).toBe(false)
  })
})

describe("Compact packing", () => {
  it("tries four first and balances a tail that can only fit three", () => {
    expect(packCompactBars([1, 2, 3, 4, 5, 6, 7, 8], (row) => row.length <= 4)).toEqual([[1, 2, 3, 4], [5, 6, 7, 8]])
    expect(packCompactBars([1, 2, 3, 4], (row) => row.length <= 3)).toEqual([[1, 2], [3, 4]])
    expect(packCompactBars([1, 2, 3, 4, 5, 6, 7], (row) => row.length <= 3)).toEqual([[1, 2, 3], [4, 5], [6, 7]])
  })

  it("uses the local width instead of imposing an earlier fallback on every row", () => {
    expect(packCompactBars([1, 2, 3, 4, 5, 6, 7, 8], (row) => !row.includes(5) || row.length <= 2))
      .toEqual([[1, 2, 3, 4], [5, 6], [7, 8]])
  })
})
