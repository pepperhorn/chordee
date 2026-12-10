// Run from the repo root with CHORDEE_BROWSER_MODULES set as in scripts/check-editor-browser.md.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { withChromium } from "./chromium.mjs"

const baselineFile = new URL("./canvas-baseline.json", import.meta.url)
const capture = process.argv.includes("--capture")
const perturb = process.argv.includes("--perturb")
assert.ok(!(capture && perturb), "Cannot record a perturbed baseline")
const { chromium, result: rows } = await withChromium(async (page) => {
  if (perturb) {
    await page.evaluate(() => {
      const measureText = CanvasRenderingContext2D.prototype.measureText
      CanvasRenderingContext2D.prototype.measureText = function (text) {
        const metrics = measureText.call(this, text)
        if (text === "Bb7b9#11/Ab") Object.defineProperty(metrics, "width", { value: metrics.width + 2 })
        return metrics
      }
    })
  }
  return page.evaluate(() => window.layoutSnapshot.run())
})

const pathDigest = (paths) => createHash("sha256").update(JSON.stringify(paths)).digest("hex")
if (capture) {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
  const snapshot = rows.map(({ name, lines, paths, positions }) => JSON.stringify({
    name, lines, paths: pathDigest(paths), positions: positions.map((value) => +value.toFixed(5)),
  }))
  await writeFile(baselineFile, `{\n  "base": "${sha}",\n  "chromium": "${chromium}",\n  "cases": [\n    ${snapshot.join(",\n    ")}\n  ]\n}\n`, { flag: "wx" })
  console.log(`Captured ${rows.length} cases from ${sha} on Chromium ${chromium}`)
} else {
  const baseline = JSON.parse(await readFile(baselineFile, "utf8"))
  assert.equal(chromium, baseline.chromium, "Chromium differs from capture")
  assert.deepEqual(rows.map(({ name }) => name), baseline.cases.map(({ name }) => name))
  let maxDelta = 0
  let positionCount = 0
  for (const [index, { name, lines, paths, positions }] of rows.entries()) {
    const expected = baseline.cases[index]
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
