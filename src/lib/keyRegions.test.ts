import { describe, expect, it } from "vitest"
import { keyRegions, signatureAccidentals } from "./keyRegions"
import { keyChangeFixture } from "./layout/parity/keyChangeFixture"
import { ChordChartSchema } from "./schema"
import { useChartStore } from "./store"

describe("bar key signatures", () => {
  it("preserves a relative-key edit without repeating the same accidental set", () => {
    const chart = keyChangeFixture(false)
    chart.meta.key = "Gm"
    chart.sections[0].measures[8].keySignature = "Bb"
    const saved = ChordChartSchema.parse(JSON.parse(JSON.stringify(chart)))
    expect(saved.sections[0].measures[8].keySignature).toBe("Bb")
    expect(keyRegions(saved).size).toBe(0)
  })

  it("persists in JSON and carries forward independently of section meter", () => {
    const chart = ChordChartSchema.parse(JSON.parse(JSON.stringify(keyChangeFixture())))
    const [a, b, c] = chart.sections
    const keys = keyRegions(chart)
    expect(a.measures[0]).not.toHaveProperty("keySignature")
    expect(keys.get(a.measures[8])).toEqual({ key: "Ab", previousKey: "Eb" })
    expect(keys.get(b.measures[0])?.key).toBe("Ab")
    expect(keys.get(b.measures[4])).toEqual({ key: "C", previousKey: "Ab" })
    expect(keys.get(c.measures[0])?.key).toBe("C")
  })

  it("does not mark a repeated or differently spelled equivalent key", () => {
    const chart = keyChangeFixture()
    const [a, b] = chart.sections
    a.measures[0].keySignature = "E♭"
    b.measures[0].keySignature = "Ab"
    const keys = keyRegions(chart)
    expect(keys.get(a.measures[0])).toBeUndefined()
    expect(keys.get(b.measures[0])).toEqual({ key: "Ab", previousKey: undefined })
  })

  it("draws the new signature, or naturals in the old clef positions for C or Am", () => {
    expect(signatureAccidentals("Ab", "treble", "Eb").map(({ type }) => type)).toEqual(Array(4).fill("flat"))
    expect(signatureAccidentals("C", "treble", "Ab")).toEqual(
      [4, 7, 3, 6].map((position) => ({ position, type: "natural" })),
    )
    expect(signatureAccidentals("Am", "bass", "G")).toEqual([{ position: 6, type: "natural" }])
    expect(signatureAccidentals("C", "none", "Ab")).toEqual([])
  })

  it("keeps key changes on their bars through append, section reorder and undoable deletion", () => {
    const chart = keyChangeFixture()
    const [section] = chart.sections
    const measure = section.measures[8]
    const store = useChartStore.getState()
    store.openLocalDocument(chart)
    const current = () => useChartStore.getState().chart
    store.addMeasure(section.id)
    expect(current().sections[0].measures.at(-1)).not.toHaveProperty("keySignature")
    store.reorderSections(0, 1)
    expect(current().sections[1].measures[8]).toMatchObject({ id: measure.id, keySignature: "Ab" })
    store.deleteMeasure(section.id, measure.id)
    expect(current().sections[1].measures.some(({ keySignature }) => keySignature === "Ab")).toBe(false)
    store.undo()
    expect(current().sections[1].measures[8]).toMatchObject({ id: measure.id, keySignature: "Ab" })
  })

  it("retains a key change when changing meter on its bar", () => {
    const chart = keyChangeFixture()
    const [section] = chart.sections
    const measure = section.measures[8]
    const store = useChartStore.getState()
    store.openLocalDocument(chart)
    store.setMeasureTimeSignature(section.id, measure.id, 5, 4)
    expect(useChartStore.getState().chart.sections[0].measures[8]).toMatchObject({
      keySignature: "Ab", timeSignature: { beats: 5, beatUnit: 4 },
    })
  })
})
