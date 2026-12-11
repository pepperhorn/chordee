import { computeLayout } from "../engine"
import { layoutConfig } from "./fixtures"
import { fineRomanceFixture, timingFixture } from "./compactFixtures"

export * from "./compactFixtures"

export function packing() {
  return [360, 390, 430].map((width) => {
    const chart = fineRomanceFixture()
    const layout = computeLayout(chart, { ...layoutConfig(chart, width), compact: { chordStyle: "compact", lyrics: false } })
    return layout.lines.filter((line) => line.elements[0]?.type === "bar").map((line) => line.elements.length)
  })
}

export function timing(runs: number) {
  const chart = timingFixture()
  const full = layoutConfig(chart, 390)
  const compact = { ...full, compact: { chordStyle: "compact", lyrics: false } as const }
  computeLayout(chart, compact)
  const durations = []
  for (let i = 0; i < runs; i++) {
    computeLayout(chart, full)
    const start = performance.now()
    computeLayout(chart, compact)
    durations.push(performance.now() - start)
  }
  return durations
}
