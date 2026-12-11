import type { ChordChart } from "../../schema"
import { measurementCache } from "../cache"
import { computeLayout } from "../engine"
import { ensureFontsReady } from "../fontReady"
import { fineRomanceFixture } from "./compactFixtures"
import { layoutConfig, layoutFixtures, whitespaceFixture } from "./fixtures"

export { measurementCache }
export { printTextMeasurer } from "../printWidths"

const screenWidths = [320, 390, 768, 1280]
// A4 portrait with the default 0.5 in margins and the tighter 0.25 in preset.
const printWidth = 595.28 - 2 * 36
const widePrintWidth = 595.28 - 2 * 18

export async function run(notationDisplay?: ChordChart["meta"]["notationDisplay"], suite = "standard") {
  await ensureFontsReady()

  const fixtures = suite === "whitespace" ? { "whitespace-lyrics": whitespaceFixture() }
    : suite === "romance" ? { "fine-romance": fineRomanceFixture() } : layoutFixtures()
  return Object.entries(fixtures).flatMap(([name, fixture]) => {
    const chart = notationDisplay ? { ...fixture, meta: { ...fixture.meta, notationDisplay } } : fixture
    const barIds = chart.sections.flatMap(({ measures }) => measures.map(({ id }) => id))
    const configs = [
      ...(suite === "romance" ? [360, 390, 430] : screenWidths).map((width) => [String(width), layoutConfig(chart, width)] as const),
      ["print", layoutConfig(chart, printWidth, true)] as const,
      ["print-quarter-inch", layoutConfig(chart, widePrintWidth, true)] as const,
      ["print-scaled", layoutConfig(chart, printWidth, true, true)] as const,
    ]
    return configs.map(([mode, config]) => {
      if (suite === "whitespace") config.fonts.lyric = "22px PetalumaScript"
      const layout = computeLayout(chart, config)
      const lines = layout.lines.map(({ elements }) =>
        elements.flatMap((el) => el.type === "bar" ? [barIds.indexOf(el.measureId) + 1] : []))
      const paths: string[] = []
      const positions: number[] = []
      function collect(value: unknown, path: string) {
        if (typeof value === "number") {
          if (!Number.isFinite(value)) throw new Error(`${name}/${mode} non-finite ${path}`)
          paths.push(path)
          positions.push(value)
        } else if (value !== null && typeof value === "object") {
          for (const [key, child] of Object.entries(value).sort(([a], [b]) => a.localeCompare(b, "en"))) {
            collect(child, path ? `${path}.${key}` : key)
          }
        }
      }
      collect(layout, "")
      return { name: `${name}/${mode}`, lines, paths, positions }
    })
  })
}
