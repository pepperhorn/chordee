import { beforeEach, describe, expect, it } from "vitest"
import type { BeatSlot, Division, SlashDuration } from "./schema"
import { measureMeter, measureRhythm } from "./slashRhythm"
import { useChartStore } from "./store"
import { createBeat, createEmptyChart } from "./utils"

type SlotEdit = Omit<Partial<BeatSlot>, "slash"> & { slash?: Partial<BeatSlot["slash"]> }

const store = useChartStore.getState

function context(measureIndex = 0) {
  const section = store().chart.sections[0]
  const measure = section.measures[measureIndex]
  const rhythm = measureRhythm(measure, measureMeter(section, measure))
  const ids = (bi: number, si: number) => [section.id, measure.id, measure.beats[bi].id, measure.beats[bi].slots[si].id] as const
  const set = (bi: number, si: number, duration?: SlashDuration) => store().setSlashDuration(...ids(bi, si), duration)
  return { section, measure, rhythm, ids, set }
}

function figure(measureIndex = 0) {
  const { measure, rhythm } = context(measureIndex)
  return measure.beats.map((beat) => beat.slots.flatMap(({ id, slash }, index) => {
    const value = rhythm.slots.get(id)!
    return slash.rest || value.covered ? [] : [[index, value.ticks]]
  }))
}

beforeEach(() => {
  const chart = createEmptyChart()
  chart.sections[0].measures[0].beats = Array.from({ length: 4 }, () => createBeat("eighth"))
  store().openLocalDocument(chart)
})

describe("authored slash durations", () => {
  it("holds across 2 and 4, preserving identifiers, lyrics, dynamics and harmony", () => {
    const chart = structuredClone(store().chart)
    const before = chart.sections[0].measures[0]
    before.beats[1].lyrics = "over the hold"
    before.beats[1].dynamics = "mf"
    before.beats[1].slots[1].chord = { root: "C", quality: "min7" }
    store().openLocalDocument(chart)
    context().set(0, 1, "quarter")
    context().set(2, 1, "quarter")
    expect(figure()).toEqual([[[0, 48], [1, 96]], [[1, 48]], [[0, 48], [1, 96]], [[1, 48]]])
    const after = context().measure
    expect(after.beats[1]).toEqual(before.beats[1])
    expect(after.beats[3]).toEqual(before.beats[3])
    expect(after.beats.flatMap((beat) => beat.slots.map(({ id }) => id)))
      .toEqual(before.beats.flatMap((beat) => beat.slots.map(({ id }) => id)))
  })

  it.each([
    ["sixteenth", "eighth", [[0, 24], [1, 48], [3, 24]]],
    ["thirtySecond", "sixteenth", [[0, 12], [1, 24], [3, 12], [4, 12], [5, 12], [6, 12], [7, 12]]],
  ] as const)("uses the %s grid as onset coordinates for a %s", (division, duration, expected) => {
    const { section, measure } = context()
    store().setBeatDivision(section.id, measure.id, measure.beats[0].id, division)
    context().set(0, 1, duration)
    expect(figure()[0]).toEqual(expected)
  })

  it("declines authored notes within a triplet and partial holds into a triplet", () => {
    const { section, measure } = context()
    store().setBeatDivision(section.id, measure.id, measure.beats[1].id, "eighthTriplet")
    const before = store().chart
    context().set(1, 1, "eighth")
    context().set(0, 1, "quarter")
    expect(store().chart).toBe(before)
    expect(figure()[1]).toEqual([[0, 32], [1, 32], [2, 32]])
  })

  it("can hold across an entire empty triplet beat from an earlier subdivision", () => {
    const chart = structuredClone(store().chart)
    const section = chart.sections[0]
    section.timeSignature = { beats: 4, beatUnit: 8 }
    section.measures[0].beats[1] = createBeat("eighthTriplet")
    store().openLocalDocument(chart)
    context().set(0, 1, "quarter")
    expect(figure()).toEqual([[[0, 24], [1, 96]], [], [[1, 24]], [[0, 24], [1, 24]]])
  })

  it.each([
    ["rest", { slash: { rest: true } }],
    ["chord", { chord: { root: "F", quality: "maj" } }],
    ["Nashville chord", { nashvilleChord: { degree: "4" } }],
    ["N.C.", { noChord: true }],
    ["articulation", { slash: { articulation: "accent" } }],
    ["tie", { slash: { tied: true } }],
    ["authored attack", { slash: { duration: "eighth" } }],
  ] as [string, SlotEdit][])(
    "refuses to cover an explicit %s", (_label, edit) => {
      const { ids, measure } = context()
      store().updateSlot(...ids(1, 0), { ...edit, slash: { ...measure.beats[1].slots[0].slash, ...edit.slash } })
      const { chart, historyIndex } = store()
      context().set(0, 1, "quarter")
      expect(store().chart).toBe(chart)
      expect(store().historyIndex).toBe(historyIndex)
    },
  )

  it("writes only one frame, rejects covered starts and lets an edit at the exact end through", () => {
    const { ids, set } = context()
    set(0, 1, "quarter")
    const written = store().chart
    set(0, 1, "quarter")
    set(1, 0, "sixteenth")
    expect(store().applyRawChordEntry(...ids(1, 0), "Am", false).kind).toBe("invalid")
    expect(store().historyIndex).toBe(1)
    expect(store().chart).toBe(written)
    store().undo()
    expect(figure()[1]).toEqual([[0, 48], [1, 48]])
    store().redo()
    expect(store().chart).toEqual(written)
    expect(store().applyRawChordEntry(...ids(1, 1), "Am", false).kind).toBe("chord")
    set(0, 1)
    expect(figure()[1]).toEqual([[0, 48], [1, 48]])
    expect(context().measure.beats[1].slots[1].chord?.root).toBe("A")
  })

  it("keeps the authored onset on compatible grids and declines a lossy grid change", () => {
    const { ids, set } = context()
    const [sectionId, measureId, beatId, slotId] = ids(0, 1)
    set(0, 1, "quarter")
    const grid = (division: Division) => store().setBeatDivision(sectionId, measureId, beatId, division)
    grid("sixteenth")
    expect(context().measure.beats[0].slots[2]).toMatchObject({ id: slotId, slash: { duration: "quarter" } })
    expect(figure()[0]).toEqual([[0, 24], [1, 24], [2, 96]])
    expect(grid("eighthTriplet")).toBe(false)
    expect(context().measure.beats[0].division).toBe("sixteenth")
    expect(store().historyIndex).toBe(2)
  })

  it("honors the propagated meter boundary, and survives JSON export and reopen", () => {
    const chart = structuredClone(store().chart)
    const { measures } = chart.sections[0]
    measures[1].timeSignature = { beats: 4, beatUnit: 8 }
    measures[2].beats = Array.from({ length: 4 }, () => createBeat("eighth"))
    store().openLocalDocument(chart)
    context(2).set(2, 1, "quarter")
    context(2).set(3, 1, "eighth")
    expect(store().historyIndex).toBe(0)
    context(2).set(3, 1, "sixteenth")
    expect(store().historyIndex).toBe(1)
    context(2).set(0, 1, "quarter")
    const rendered = figure(2)
    expect(rendered).toEqual([[[0, 24], [1, 96]], [], [[1, 24]], [[0, 24], [1, 24]]])
    const exported = store().exportJSON()
    store().openLocalDocument(createEmptyChart())
    expect(store().importJSON(exported)).toBe(true)
    expect(figure(2)).toEqual(rendered)
    expect(context(2).measure.beats[0].slots[1].slash.duration).toBe("quarter")
  })

  it("does not change a read-only document or make a duration on a rest", () => {
    const { ids, set, measure } = context()
    const [sectionId, measureId, beatId, slotId] = ids(0, 1)
    const slash = measure.beats[0].slots[1].slash
    store().updateSlot(sectionId, measureId, beatId, slotId, { slash: { ...slash, rest: true } })
    set(0, 1, "eighth")
    expect(store().historyIndex).toBe(1)
    useChartStore.setState((state) => ({ ui: { ...state.ui, readOnly: true } }))
    const before = store().chart
    set(2, 1, "quarter")
    expect(store().chart).toBe(before)
    expect(store().historyIndex).toBe(1)
  })
})
