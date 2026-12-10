import assert from "node:assert/strict"
import { readFile, writeFile } from "node:fs/promises"
import { browserScript, withChromium } from "./chromium.mjs"

const candidate = await browserScript(new URL("./timing.ts", import.meta.url).pathname, "layoutTiming")
const [mode, filename] = process.argv.slice(2)
if (mode === "--capture") await writeFile(filename, candidate, { flag: "wx" })
const base = mode === "--compare" ? await readFile(filename, "utf8") : null
async function run(code) {
  return (await withChromium(async (page) => {
    await page.addScriptTag({ content: code })
    return page.evaluate(() => window.layoutTiming.measure())
  })).result
}
const baseRuns = []
const candidateRuns = []
if (base) {
  for (let trial = 0; trial < 3; trial++) {
    if (trial % 2 === 0) {
      baseRuns.push(await run(base))
      candidateRuns.push(await run(candidate))
    } else {
      candidateRuns.push(await run(candidate))
      baseRuns.push(await run(base))
    }
  }
} else {
  candidateRuns.push(await run(candidate))
}

function report(runs) {
  if (!runs.length) return null
  const median = (field) => runs.map((run) => run[field]).sort((a, b) => a - b)[Math.floor(runs.length / 2)]
  return { ...runs[0], medianWarmMs: median("medianWarmMs"), medianResetWidthCacheMs: median("medianResetWidthCacheMs") }
}
const before = report(baseRuns)
const result = report(candidateRuns)
const ratio = before && result.medianWarmMs / before.medianWarmMs
console.log(JSON.stringify({ trials: candidateRuns.length, base: before, result, warmRatio: ratio }, null, 2))
for (const run of candidateRuns) {
  assert.equal(run.bars, 64)
  assert.ok(run.initialMeasurements > 0)
  assert.equal(run.resizeMeasurements, 0)
  assert.notEqual(run.wideLines, run.narrowLines)
}
if (before) assert.ok(ratio <= 1.2, `64-bar layout is ${ratio.toFixed(2)}× base`)
