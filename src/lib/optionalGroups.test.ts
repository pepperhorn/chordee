import { afterEach, describe, expect, it } from "vitest"
import { aprilShowers } from "../../scripts/fixtures/april-showers"
import { exportToMarkdown } from "./io"
import { optionalEditContext, optionalGroupEndpoints, optionalGroups, validOptionalGroups } from "./optionalGroups"
import { useChartStore } from "./store"
import { createBeat, deepClone } from "./utils"

const store = useChartStore.getState
const slot = (bar: number, beat: number) => store().chart.sections[0].measures[bar - 1].beats[beat - 1].slots[0]
const id = (beat: number) => `april-bar-1-beat-${beat}-slot`
const section = () => store().chart.sections[0]
const withoutOptions = (chart: ReturnType<typeof aprilShowers>) => {
  const output = deepClone(chart.sections)
  for (const section of output) for (const bar of section.measures) for (const beat of bar.beats) {
    for (const slot of beat.slots) delete slot.optional
  }
  return output
}

afterEach(() => {
  store().setViewMode("full")
  store().openLocalDocument(aprilShowers(false))
})

describe("optional chord groups", () => {
  it("derives single, adjacent and cross-bar endpoints in onset order", () => {
    const [section] = aprilShowers(true, true).sections
    const groups = optionalGroups(section)
    const endpoints = optionalGroupEndpoints(section)
    expect(validOptionalGroups(section)).toBe(true)
    expect(endpoints.get(groups.get("single")![0].slot)).toEqual({ first: true, last: true })
    expect(groups.get("inside-line")!.map(({ measure, beatIndex }) => [measure.id, beatIndex])).toEqual([
      ["april-bar-2", 3], ["april-bar-3", 0],
    ])
    expect(groups.get("wrap")!.map(({ slot }) => endpoints.get(slot))).toEqual([
      { first: true, last: false }, { first: false, last: true },
    ])
  })

  it.each([["a", "b", "a", "b"], ["a", "b", "b", "a"]])("rejects overlapping or nested ranges (%s %s %s %s)", (...ids) => {
    const chart = aprilShowers(false)
    for (const [index, groupId] of ids.entries()) {
      chart.sections[0].measures[0].beats[index].slots[0].optional = { chord: { root: "C", quality: "maj" }, groupId }
    }
    expect(validOptionalGroups(chart.sections[0])).toBe(false)
    expect(store().importJSON(JSON.stringify(chart))).toBe(false)
  })

  it("does not join ids across sections", () => {
    const [first] = aprilShowers().sections
    const second = deepClone(first)
    second.id = "second"
    expect(optionalGroups(first).get("april-pair")).toHaveLength(2)
    expect(optionalGroups(second).get("april-pair")).toHaveLength(2)
    expect(validOptionalGroups(first) && validOptionalGroups(second)).toBe(true)
  })

  it("adds, extends and edits a slash bass while keeping the entire primary timeline", () => {
    const chart = aprilShowers(false)
    store().openLocalDocument(chart)
    expect(store().setOptionalChord("april", id(3), "F#dim", false)).toBeNull()
    expect(store().setOptionalChord("april", id(4), "Bm7b5/F", true)).toBeNull()
    expect(store().historyIndex).toBe(2)
    expect(slot(1, 3).chord).toEqual({ root: "F", quality: "dom7" })
    expect(slot(1, 4).chord).toBeNull()
    expect(slot(1, 4).optional?.groupId).toBe(slot(1, 3).optional?.groupId)
    expect(store().setOptionalChord("april", id(4), "/Ab", false)).toBeNull()
    expect(slot(1, 4).optional?.chord).toEqual({ root: "B", quality: "hdim7", bass: "Ab" })
    store().undo()
    expect(slot(1, 4).optional?.chord.bass).toBe("F")
    store().redo()
    expect(slot(1, 4).optional?.chord.bass).toBe("Ab")
    expect(withoutOptions(store().chart)).toEqual(chart.sections)
    const exported = store().exportJSON()
    expect(store().importJSON(exported)).toBe(true)
    expect(slot(1, 4).optional?.chord.bass).toBe("Ab")
  })

  it("uses the next and previous member when deleting endpoints, and removes the empty group", () => {
    store().openLocalDocument(aprilShowers())
    expect(store().removeOptionalChord("april", id(3))).toBe(true)
    expect(optionalGroupEndpoints(section()).get(slot(1, 4))).toEqual({ first: true, last: true })
    store().undo()
    expect(store().removeOptionalChord("april", id(4))).toBe(true)
    expect(optionalGroupEndpoints(section()).get(slot(1, 3))).toEqual({ first: true, last: true })
    expect(store().removeOptionalChord("april", id(3))).toBe(true)
    expect(optionalGroups(section()).size).toBe(0)
  })

  it("ends a group early in one undoable step", () => {
    store().openLocalDocument(aprilShowers(true, true))
    const first = "april-bar-2-beat-4-slot"
    expect(optionalEditContext(section(), first)?.canEnd).toBe(true)
    expect(store().endOptionalGroup("april", first)).toBe(true)
    expect(store().historyIndex).toBe(1)
    expect(optionalGroupEndpoints(section()).get(slot(2, 4))).toEqual({ first: true, last: true })
    store().undo()
    expect(optionalGroupEndpoints(section()).get(slot(2, 4))).toEqual({ first: true, last: false })
  })

  it("only extends the surrounding group when adding inside its span", () => {
    store().openLocalDocument(aprilShowers())
    store().removeOptionalChord("april", id(4))
    expect(store().setOptionalChord("april", "april-bar-2-beat-1-slot", "Dm7", true)).toBeNull()
    expect(store().setOptionalChord("april", id(4), "G6", false)).toBe("This position is inside an optional group")
    expect(store().setOptionalChord("april", id(4), "G6", true)).toBeNull()
    expect(optionalGroups(section()).size).toBe(1)
  })

  it("trims beyond the new meter without losing the primary beat, and re-derives a deleted bar's endpoint", () => {
    const chart = aprilShowers(true, true)
    chart.sections[0].measures[0].beats[3].slots[0].chord = { root: "C", quality: "maj" }
    store().openLocalDocument(chart)
    store().setMeasureTimeSignature("april", "april-bar-1", 3, 4)
    expect(slot(1, 3).optional?.chord.root).toBe("F#")
    expect(slot(2, 1).optional).toBeUndefined()
    expect(slot(2, 1).chord?.root).toBe("C")
    store().undo()
    store().deleteMeasure("april", "april-bar-5")
    expect(optionalGroups(section()).get("wrap")).toHaveLength(1)
    expect(optionalGroupEndpoints(section()).get(slot(4, 4))).toEqual({ first: true, last: true })
  })

  it("preserves a subdivision's exact onset, refusing a grid on which it would move", () => {
    const chart = aprilShowers(false)
    const bar = chart.sections[0].measures[0]
    const beat = createBeat("eighth")
    beat.slots[1].optional = { chord: { root: "C", quality: "maj" }, groupId: "half-beat" }
    bar.beats[0] = beat
    store().openLocalDocument(chart)
    expect(store().setBeatDivision("april", bar.id, beat.id, "quarter")).toBe(false)
    expect(store().setBeatDivision("april", bar.id, beat.id, "sixteenth")).toBe(true)
    expect(section().measures[0].beats[0].slots.map((slot) => slot.optional?.groupId)).toEqual([
      undefined, undefined, "half-beat", undefined,
    ])
  })

  it("guards all editing actions in Compact and read-only", () => {
    const chart = aprilShowers()
    store().openSharedDocument(chart, { readOnly: true, activeShare: null, canFork: false })
    const assertGuarded = () => {
      expect(store().setOptionalChord("april", id(3), "Dm", false)).toBe("Chart is read-only")
      expect(store().endOptionalGroup("april", id(3))).toBe(false)
      expect(store().removeOptionalChord("april", id(3))).toBe(false)
      expect(store().chart.sections).toEqual(chart.sections)
    }
    assertGuarded()
    store().openLocalDocument(chart)
    store().setViewMode("compact")
    assertGuarded()
  })

  it("keeps Markdown changes after the primary grid and writes beat positions and real endpoints", () => {
    const primaryOnly = exportToMarkdown(aprilShowers(false))
    const withOptions = exportToMarkdown(aprilShowers(true, true))
    expect(withOptions).toContain("Bar 1, beat 3, 4: [opt: (F#dim Bm7b5/F)]")
    expect(withOptions).toContain("Bar 2, beat 4: [opt: (A7 …]")
    expect(withOptions).toContain("Bar 3, beat 1: [opt: … Dm7)]")
    expect(withOptions.split("\n").filter((line) => !line.includes("[opt:")).join("\n")).toBe(primaryOnly)
  })
})
