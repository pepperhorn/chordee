import { computeLayout } from "../engine"
import { ensureFontsReady } from "../fontReady"
import { fineRomanceFixture } from "./compactFixtures"
import { layoutConfig, layoutFixtures, whitespaceFixture } from "./fixtures"

export async function optionalParity() {
  await ensureFontsReady()
  const fixtures = { ...layoutFixtures(), whitespace: whitespaceFixture(), romance: fineRomanceFixture() }
  return Object.entries(fixtures).flatMap(([fixture, original]) => {
    const chart = structuredClone(original)
    chart.sections.forEach((section, si) => {
      section.id = `section-${si}`
      section.measures.forEach((measure, mi) => {
        measure.id = `${section.id}-bar-${mi}`
        measure.beats.forEach((beat, bi) => {
          beat.id = `${measure.id}-beat-${bi}`
          beat.slots.forEach((slot, i) => { slot.id = `${beat.id}-slot-${i}` })
        })
      })
    })
    const full = (width: number) => layoutConfig(chart, width)
    const configs = [
      ...[320, 390, 768, 1280].map((width) => [`Full/${width}`, full(width)] as const),
      ...[360, 390, 430].map((width) => [
        `Compact/${width}`, { ...full(width), compact: { chordStyle: "compact", lyrics: true } as const },
      ] as const),
      ["Print/auto", layoutConfig(chart, 523.28, true)],
      ["Print/fixed", layoutConfig(chart, 559.28, true, true)],
    ] as const
    return configs.map(([mode, config]) => {
      const ids = chart.sections.flatMap(({ measures }) => measures.map(({ id }) => id))
      const layout = computeLayout(chart, config)
      return {
        name: `${fixture}/${mode}`,
        bars: layout.lines.map(({ elements }) => elements.flatMap((el) => el.type === "bar" ? [ids.indexOf(el.measureId)] : [])),
        layout,
      }
    })
  })
}
