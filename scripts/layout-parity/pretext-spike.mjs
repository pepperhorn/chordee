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
    const { measurementCache: cache, printTextMeasurer, run } = window.layoutSnapshot
    const canvas = CanvasRenderingContext2D.prototype
    const measureCanvas = canvas.measureText
    const measureText = cache.measureText.bind(cache)
    const measureRich = cache.measureRich.bind(cache)
    const context = document.createElement("canvas").getContext("2d")
    const measured = new Map()
    function record(text, font, print) {
      const stamp = JSON.stringify([print, font, text])
      if (measured.has(stamp)) return
      context.font = font
      const { width, actualBoundingBoxLeft, actualBoundingBoxRight } = measureCanvas.call(context, text)
      measured.set(stamp, {
        text, font, print, advance: width,
        base: print ? Math.max(width, width + 2 * actualBoundingBoxLeft, 2 * actualBoundingBoxRight - width) : width,
      })
    }

    cache.measureText = (text, font) => {
      if (!new Error().stack.includes("computePrintBars")) record(text, font, false)
      return measureText(text, font)
    }
    cache.measureRich = (items) => {
      for (const { text, font } of items) record(text, font, false)
      return measureRich(items)
    }
    canvas.measureText = function (text) {
      if (this !== context && new Error().stack.includes("computePrintBars")) record(text, this.font, true)
      return measureCanvas.call(this, text)
    }
    try {
      for (const display of ["chords", "both", "nashville"]) await run(display)
      await run(undefined, "whitespace")
    } finally {
      cache.measureText = measureText
      cache.measureRich = measureRich
      canvas.measureText = measureCanvas
    }

    const { prepareWithSegments, measureNaturalWidth, prepareRichInline, walkRichInlineLineRanges } = window.pretext
    const printWidth = printTextMeasurer()
    const comparisons = [...measured.values()].map((row) => {
      const pretext = measureNaturalWidth(prepareWithSegments(row.text, row.font, { whiteSpace: "pre-wrap" }))
      const width = row.print ? printWidth(row.text, row.font) : pretext
      return { ...row, pretext, width, delta: Math.abs(row.base - width) }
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
  italicDynamic: comparisons.find(({ print, text }) => print && text === "mf"),
  failures,
  boxes: { pass: boxPass, widths, maxWidth, lines, expected },
}, null, 2))
process.exitCode = advanceFailures.length || failures.length || !boxPass ? 1 : 0
