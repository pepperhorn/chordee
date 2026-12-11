import { prepareRichInline, walkRichInlineLineRanges } from "@chenglou/pretext/rich-inline"
import { describe, expect, it } from "vitest"
import { barsFit, exactBarRows, packBalancedBars, rowWidth, scaleToFit } from "./barPacking"

describe("Pretext bar packing", () => {
  it("breaks between boxes and puts an oversized bar on its own row", () => {
    const widths = [30, 30, 110, 30, 30]
    const lines: number[][] = []
    walkRichInlineLineRanges(prepareRichInline(widths.map((width) => ({ width }))), 60, (line) => {
      lines.push(line.fragments.map(({ itemIndex }) => itemIndex))
    })
    expect(lines).toEqual([[0, 1], [2], [3, 4]])
  })

  it("chunks explicit counts separately from physical widths and measures their scale", () => {
    expect(exactBarRows([40, 40, 65, 65, 40, 40, 65], 3)).toEqual([[40, 40, 65], [65, 40, 40], [65]])
    expect(rowWidth([40, 40, 65, 8])).toBe(153)
    expect(scaleToFit(100, 153)).toBeCloseTo(100 / 153)
  })

  it("does not let Pretext's fit epsilon admit a bar past the print edge", () => {
    expect(barsFit([30, 30], 60)).toBe(true)
    expect(barsFit([30, 30], 59.999)).toBe(false)
  })
})

describe("balanced screen packing", () => {
  it("tries four first and balances a tail that can only fit three", () => {
    expect(packBalancedBars([1, 2, 3, 4, 5, 6, 7, 8], (row) => row.length <= 4)).toEqual([[1, 2, 3, 4], [5, 6, 7, 8]])
    expect(packBalancedBars([1, 2, 3, 4], (row) => row.length <= 3)).toEqual([[1, 2], [3, 4]])
    expect(packBalancedBars([1, 2, 3, 4, 5, 6, 7], (row) => row.length <= 3)).toEqual([[1, 2, 3], [4, 5], [6, 7]])
  })

  it("looks past a locally fitting four to avoid a singleton", () => {
    const bars = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(packBalancedBars(bars, (row) => row.length <= (row.includes(8) ? 2 : row.includes(5) ? 3 : 4)))
      .toEqual([[1, 2, 3], [4, 5, 6], [7, 8]])
  })

  it("can keep Compact on its fallback instead of growing after a tight row", () => {
    const bars = [1, 2, 3, 4, 5, 6, 7, 8]
    expect(packBalancedBars(bars, (row) => row.length <= (row.includes(4) ? 2 : 3), { avoidGrowingRows: true }))
      .toEqual([[1, 2], [3, 4], [5, 6], [7, 8]])
  })

  it("uses the local width instead of imposing an earlier fallback on every row", () => {
    expect(packBalancedBars([1, 2, 3, 4, 5, 6, 7, 8], (row) => !row.includes(5) || row.length <= 2))
      .toEqual([[1, 2, 3], [4, 5], [6, 7, 8]])
  })
})
