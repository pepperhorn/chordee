// Run from the repo root with CHORDEE_BROWSER_MODULES set as in scripts/check-editor-browser.md.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { rolldown } from "rolldown"

const origin = "http://localhost:5480"
const baselineFile = new URL("./canvas-baseline.json", import.meta.url)
const fontFamilies = ["Petaluma", "PetalumaScript", "PetalumaText"]
const require = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), "runner.cjs"))
assert.equal(require("./playwright/package.json").version, "1.64.1")
const { chromium } = require("./playwright")
const bundle = await rolldown({ input: new URL("./snapshot.ts", import.meta.url).pathname, platform: "browser" })
const { output: [{ code }] } = await bundle.generate({ format: "iife", name: "layoutSnapshot", codeSplitting: false })
await bundle.close()
const browser = await chromium.launch()
let rows
try {
  const page = await browser.newPage()
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (url.pathname === "/") {
      const css = fontFamilies.map((family) =>
        `@font-face{font-family:"${family}";src:url("/fonts/${family}.woff2")}`).join("")
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><style>${css}</style>` })
    }
    if (fontFamilies.some((family) => url.pathname === `/fonts/${family}.woff2`)) {
      return route.fulfill({ contentType: "font/woff2", path: resolve("public", "." + url.pathname) })
    }
    return route.abort()
  })
  await page.goto(origin)
  await page.addScriptTag({ content: code })
  rows = await page.evaluate(() => window.layoutSnapshot.run())
} finally {
  await browser.close()
}

const pathDigest = (paths) => createHash("sha256").update(JSON.stringify(paths)).digest("hex")
if (process.argv.includes("--capture")) {
  const sha = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim()
  const snapshot = rows.map(({ name, lines, paths, positions }) => JSON.stringify({
    name, lines, paths: pathDigest(paths), positions: positions.map((value) => +value.toFixed(5)),
  }))
  await writeFile(baselineFile, `{\n  "base": "${sha}",\n  "chromium": "${browser.version()}",\n  "cases": [\n    ${snapshot.join(",\n    ")}\n  ]\n}\n`, { flag: "wx" })
  console.log(`Captured ${rows.length} cases from ${sha} on Chromium ${browser.version()}`)
} else {
  const baseline = JSON.parse(await readFile(baselineFile, "utf8"))
  assert.equal(browser.version(), baseline.chromium, "Chromium differs from capture")
  assert.deepEqual(rows.map(({ name }) => name), baseline.cases.map(({ name }) => name))
  let maxDelta = 0
  let positionCount = 0
  for (const [{ name, lines, paths, positions }, expected] of rows.map((row, i) => [row, baseline.cases[i]])) {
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
  console.log(`${rows.length} line assignments, ${positionCount} numeric positions, max Δ ${maxDelta.toFixed(5)} px (Chromium ${browser.version()})`)
}
