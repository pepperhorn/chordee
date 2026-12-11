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
const printOnly = process.argv.includes("--print-only")
const refreshScreen = process.argv.includes("--refresh-screen")
assert.ok(!((capture || refreshScreen) && (perturb || printOnly)), "Cannot record a filtered or perturbed baseline")
assert.ok(!(capture && refreshScreen), "Use capture or refresh, not both")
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
const isPrint = ({ name }) => name.includes("/print")
const snapshot = ({ name, lines, paths, positions }) => ({
  name, lines, paths: pathDigest(paths), positions: positions.map((value) => +value.toFixed(5)),
})
const testSha = () => process.env.CHORDEE_BASE_SHA ?? execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
async function writeBaseline(file, { base, screen, chromium }, cases, flag = "w") {
  const meta = { base, ...(screen && { screen }), chromium }
  const header = Object.entries(meta).map(([key, value]) => `  "${key}": "${value}"`).join(",\n")
  await writeFile(file, `{\n${header},\n  "cases": [\n    ${cases.map((item) => JSON.stringify(item)).join(",\n    ")}\n  ]\n}\n`, { flag })
}

if (capture) {
  const sha = testSha()
  assert.match(sha, /^[0-9a-f]{40}$/)
  await writeBaseline(baselineFile, { base: sha, chromium }, rows.map(snapshot), "wx")
  console.log(`Captured ${rows.length} cases from ${sha} on Chromium ${chromium}`)
} else {
  const files = whitespaceOnly || romanceOnly ? [baselineFile] : baselineFiles
  const baselines = await Promise.all(files.map(async (file) => ({
    file, ...JSON.parse(await readFile(file, "utf8")),
  })))
  const cases = baselines.flatMap((baseline) => {
    assert.equal(chromium, baseline.chromium, "Chromium differs from capture")
    return baseline.cases
  })
  assert.deepEqual(rows.map(({ name }) => name), cases.map(({ name }) => name))

  if (refreshScreen) {
    const next = new Map(rows.map((row) => [row.name, snapshot(row)]))
    const assignment = (lines) => lines.map((line) => line.length ? line.join(",") : "§").join(" / ")
    console.log("| Fixture | Before | After |")
    console.log("|---|---|---|")
    for (const expected of cases) {
      const current = next.get(expected.name)
      if (isPrint(expected)) {
        assert.deepEqual(current, expected, `${expected.name} print baseline changed`)
        continue
      }
      if (expected.name.endsWith("/1280") && expected.lines.filter((line) => line.length).every((line) => line.length === 4)) {
        assert.deepEqual(current.lines, expected.lines, `${expected.name} desktop 4-bar line assignment`)
      }
      if (JSON.stringify(current) !== JSON.stringify(expected)) {
        console.log(`| ${expected.name} | ${assignment(expected.lines)} | ${assignment(current.lines)} |`)
      }
    }
    for (const baseline of baselines) {
      await writeBaseline(baseline.file, { ...baseline, screen: testSha() }, baseline.cases.map((expected) =>
        isPrint(expected) ? expected : next.get(expected.name)))
    }
  } else {
    let maxDelta = 0
    let positionCount = 0
    let caseCount = 0
    for (const [index, { name, lines, paths, positions }] of rows.entries()) {
      const expected = cases[index]
      if (printOnly && !isPrint(expected)) continue
      assert.deepEqual(lines, expected.lines, `${name} line assignment`)
      assert.equal(pathDigest(paths), expected.paths, `${name} position paths`)
      assert.equal(positions.length, expected.positions.length, `${name} position count`)
      for (const [i, actual] of positions.entries()) {
        const delta = Math.abs((isPrint(expected) ? +actual.toFixed(5) : actual) - expected.positions[i])
        assert.ok(delta <= (isPrint(expected) ? 0 : 0.5), `${name} ${paths[i]}: expected ${expected.positions[i]}, got ${actual} (Δ ${delta.toFixed(5)} px)`)
        maxDelta = Math.max(maxDelta, delta)
        positionCount++
      }
      caseCount++
    }
    console.log(`${caseCount} line assignments, ${positionCount} numeric positions, max Δ ${maxDelta.toFixed(5)} px (Chromium ${chromium})`)
  }
}
