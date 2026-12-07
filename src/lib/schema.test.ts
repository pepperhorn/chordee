import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { ChordChartSchema } from "./schema"

describe("chart ID parsing without native UUIDs", () => {
  const getRandomValues = vi.fn(crypto.getRandomValues.bind(crypto))
  const chart = { version: "1.0", meta: { title: "Imported chart" }, sections: [] }

  beforeEach(() => {
    getRandomValues.mockClear()
    vi.stubGlobal("crypto", { getRandomValues })
  })

  afterEach(() => vi.unstubAllGlobals())

  it("generates a fresh v4 UUID for each missing ID", () => {
    const first = ChordChartSchema.parse(chart)
    const second = ChordChartSchema.parse(chart)
    const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(first.meta.id).toMatch(v4)
    expect(second.meta.id).toMatch(v4)
    expect(first.meta.id).not.toBe(second.meta.id)
    expect(getRandomValues).toHaveBeenCalledTimes(2)
  })

  it("preserves an explicit valid ID without generating one", () => {
    const id = "cba43277-5bc7-4cad-b934-c226c69f8ce1"
    expect(ChordChartSchema.parse({ ...chart, meta: { ...chart.meta, id } }).meta.id).toBe(id)
    expect(getRandomValues).not.toHaveBeenCalled()
  })

  it.each(["not-a-uuid", "", null])("rejects an invalid explicit ID (%j)", (id) => {
    const result = ChordChartSchema.safeParse({ ...chart, meta: { ...chart.meta, id } })
    expect(result.error?.issues).toEqual([expect.objectContaining({ path: ["meta", "id"] })])
    expect(getRandomValues).not.toHaveBeenCalled()
  })
})
