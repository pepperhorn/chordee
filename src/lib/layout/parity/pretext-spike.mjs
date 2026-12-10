// Install @chenglou/pretext@1.0.0 alongside the external Playwright runner, not in the app.
import assert from "node:assert/strict"
import { isDeepStrictEqual } from "node:util"
import { browserScript, runner, withChromium } from "./chromium.mjs"

assert.equal(runner("@chenglou/pretext/package.json").version, "1.0.0")
const entry = "\0pretext-spike"
const text = runner.resolve("@chenglou/pretext")
const rich = runner.resolve("@chenglou/pretext/rich-inline")
const code = await browserScript(entry, "pretext", [{
  name: "spike-entry",
  resolveId(id) { if (id === entry) return id },
  load(id) {
    if (id === entry) return `
      export { prepareWithSegments, measureNaturalWidth } from ${JSON.stringify(text)};
      export { prepareRichInline, walkRichInlineLineRanges } from ${JSON.stringify(rich)};
    `
  },
}])

const evidence = await withChromium(async (page) => {
  await page.addScriptTag({ content: code })
  return page.evaluate(async () => {
    const measured = new Map()
    const measureText = CanvasRenderingContext2D.prototype.measureText
    CanvasRenderingContext2D.prototype.measureText = function (text) {
      const metrics = measureText.call(this, text)
      const print = new Error().stack.includes("computePrintBars")
      const stamp = JSON.stringify([print, this.font, text])
      if (!measured.has(stamp)) {
        const { width, actualBoundingBoxLeft, actualBoundingBoxRight } = metrics
        measured.set(stamp, {
          text, font: this.font, print, advance: width,
          base: print ? Math.max(width, width + 2 * actualBoundingBoxLeft, 2 * actualBoundingBoxRight - width) : width,
        })
      }
      return metrics
    }
    try {
      for (const display of ["chords", "both", "nashville"]) await window.layoutSnapshot.run(display)
    } finally {
      CanvasRenderingContext2D.prototype.measureText = measureText
    }

    const { prepareWithSegments, measureNaturalWidth, prepareRichInline, walkRichInlineLineRanges } = window.pretext
    const comparisons = [...measured.values()].map((row) => {
      const pretext = measureNaturalWidth(prepareWithSegments(row.text, row.font))
      return { ...row, pretext, delta: Math.abs(row.base - pretext) }
    }).sort((a, b) => b.delta - a.delta)
    const widths = [30, 30, 110, 30, 30]
    const maxWidth = 60
    const lines = []
    walkRichInlineLineRanges(prepareRichInline(widths.map((width) => ({ width }))), maxWidth, (line) => {
      lines.push({ items: line.fragments.map(({ itemIndex }) => itemIndex), width: line.width })
    })
    return { comparisons, widths, maxWidth, lines }
  })
})

const { result: { comparisons, widths, maxWidth, lines } } = evidence
assert.ok(comparisons.some(({ print }) => print) && comparisons.some(({ print }) => !print), "Expected screen and print samples")
const expected = [{ items: [0, 1], width: 60 }, { items: [2], width: 110 }, { items: [3, 4], width: 60 }]
const boxPass = isDeepStrictEqual(lines, expected)
const failures = comparisons.filter(({ delta }) => delta > 0.5)
const advanceFailures = comparisons.filter(({ advance, pretext }) => Math.abs(advance - pretext) > 0.5)
console.log(JSON.stringify({
  chromium: evidence.chromium,
  comparisons: comparisons.length,
  screen: comparisons.filter(({ print }) => !print).length,
  print: comparisons.filter(({ print }) => print).length,
  failureCount: failures.length,
  advanceFailureCount: advanceFailures.length,
  worstScreen: comparisons.find(({ print }) => !print),
  worstPrint: comparisons.find(({ print }) => print),
  failures,
  boxes: { pass: boxPass, widths, maxWidth, lines, expected },
}, null, 2))
process.exitCode = failures.length || !boxPass ? 1 : 0
