import { describe, expect, it } from "vitest"
import { splitSlashChord, stackSlashRuns } from "./slashChord"

const run = (right: number, ascent: number, descent = 0, y = 0) => ({
  x: 0, y, left: 0, right, advance: right, ascent, descent,
})

describe("stacked slash chord runs", () => {
  it("keeps a 6/9 extension and bass walks inline", () => {
    expect(splitSlashChord("C6/9")).toBeUndefined()
    expect(splitSlashChord("/Bb")).toBeUndefined()
    expect(splitSlashChord("C6/9/E♭")).toEqual({ upper: "C6/9", bass: "E♭" })
  })

  it("keeps the upper and bass ink apart when their heights overlap", () => {
    const [upper, slash, bass] = stackSlashRuns([run(24, 14)], run(10, 12), [run(8, 11)], 20)
    expect(upper.y).toBeCloseTo(-3.6)
    expect(bass.y).toBeCloseTo(3.6)
    expect(bass.x).toBeCloseTo(24.2)
    expect(slash.x + slash.right / 2).toBeCloseTo((upper.right + bass.x) / 2)
  })

  it("uses space below an already raised run", () => {
    const result = stackSlashRuns([run(20, 14), { ...run(8, 12, 0, -10), x: 20 }], run(10, 12), [run(8, 11)], 20)
    expect(result.at(-1)?.x).toBeCloseTo(23)
  })
})
