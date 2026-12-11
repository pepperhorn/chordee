// Run from the repo root with CHORDEE_BROWSER_MODULES set as in scripts/check-editor-browser.md.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { layoutSource, withChromium } from "./chromium.mjs"

const whitespaceOnly = process.argv.includes("--whitespace-only")
const romanceOnly = process.argv.includes("--romance")
const baselineFiles = [layoutSource("canvas-baseline.json"), layoutSource("canvas-whitespace-baseline.json")]
const baselineFile = romanceOnly ? layoutSource("fine-romance-baseline.json") : baselineFiles[Number(whitespaceOnly)]
const capture = process.argv.includes("--capture")
const perturb = process.argv.includes("--perturb")
assert.ok(!(capture && perturb), "Cannot record a perturbed baseline")
const { chromium, result: rows } = await withChromium(async (page) => {
  if (perturb) {
    await page.evaluate(() => {
      const cache = window.layoutSnapshot.measurementCache
      const measure = cache.measureRich.bind(cache)
      cache.measureRich = (items) => measure(items) + (items[0]?.text === "Bb7b9#11/Ab" ? 2 : 0)
    })
  }
  return page.evaluate(async ({ whitespaceOnly, romanceOnly, capture }) => {
    if (romanceOnly) return window.layoutSnapshot.run(undefined, "romance")
    if (whitespaceOnly) return window.layoutSnapshot.run(undefined, "whitespace")
    const standard = await window.layoutSnapshot.run()
    return capture ? standard : [...standard, ...await window.layoutSnapshot.run(undefined, "whitespace")]
  }, { whitespaceOnly, romanceOnly, capture })
})

const pathDigest = (paths) => createHash("sha256").update(JSON.stringify(paths)).digest("hex")
if (capture) {
  const sha = process.env.CHORDEE_BASE_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
  assert.match(sha, /^[0-9a-f]{40}$/)
  const snapshot = rows.map(({ name, lines, paths, positions }) => JSON.stringify({
    name, lines, paths: pathDigest(paths), positions: positions.map((value) => +value.toFixed(5)),
  }))
  await writeFile(baselineFile, `{\n  "base": "${sha}",\n  "chromium": "${chromium}",\n  "cases": [\n    ${snapshot.join(",\n    ")}\n  ]\n}\n`, { flag: "wx" })
  console.log(`Captured ${rows.length} cases from ${sha} on Chromium ${chromium}`)
} else {
  const files = whitespaceOnly || romanceOnly ? [baselineFile] : baselineFiles
  const cases = []
  for (const file of files) {
    const baseline = JSON.parse(await readFile(file, "utf8"))
    assert.equal(chromium, baseline.chromium, "Chromium differs from capture")
    cases.push(...baseline.cases)
  }
  assert.deepEqual(rows.map(({ name }) => name), cases.map(({ name }) => name))
  let maxDelta = 0
  let positionCount = 0
  for (const [index, { name, lines, paths, positions }] of rows.entries()) {
    const expected = cases[index]
    assert.deepEqual(lines, expected.lines, `${name} line assignment`)
    assert.equal(pathDigest(paths), expected.paths, `${name} position paths`)
    assert.equal(positions.length, expected.positions.length, `${name} position count`)
    for (const [i, actual] of positions.entries()) {
      const delta = Math.abs(actual - expected.positions[i])
      assert.ok(delta <= 0.5, `${name} ${paths[i]}: expected ${expected.positions[i]}, got ${actual} (Δ ${delta.toFixed(5)} px)`)
      maxDelta = Math.max(maxDelta, delta)
      positionCount++
    }
  }
  console.log(`${rows.length} line assignments, ${positionCount} numeric positions, max Δ ${maxDelta.toFixed(5)} px (Chromium ${chromium})`)
}
