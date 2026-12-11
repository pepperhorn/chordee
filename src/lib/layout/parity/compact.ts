import { computeLayout } from "../engine"
import { layoutConfig } from "./fixtures"
import { timingFixture } from "./compactFixtures"

export * from "./compactFixtures"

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
