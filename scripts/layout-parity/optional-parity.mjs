// Copy this file and optionalParity.ts to a clean base checkout to capture its baseline.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile, writeFile } from "node:fs/promises"
import { browserScript, layoutSource, withChromium } from "./chromium.mjs"

const [mode, path] = process.argv.slice(2)
assert.ok(path && ["--capture", "--compare", "--broken"].includes(mode), "Usage: optional-parity.mjs --capture|--compare|--broken BASELINE")
const plugins = mode === "--broken" ? [{
  name: "empty-optional-group",
  transform(code, id) {
    if (!id.endsWith("/src/lib/layout/engine.ts")) return
    const line = "const layout = computePrimaryLayout(chart, config)"
    assert.ok(code.includes(line), "Candidate layout hook not found")
    return code.replace(line, `${line}
      // Deliberately broken fixture: reserve a 21px row for an empty group.
      const emptyGroup = { height: 21, y: 0, items: [] }
      const system = layout.lines.find((line) => line.elements.some((el) => el.type === "bar"))
      if (system) {
        system.optionalRow = emptyGroup
        system.height += emptyGroup.height
        for (const later of layout.lines.slice(layout.lines.indexOf(system) + 1)) later.y += emptyGroup.height
        layout.totalHeight += emptyGroup.height
      }`)
  },
}] : []
const code = await browserScript(layoutSource("optionalParity.ts").pathname, "proof", plugins)
const { chromium, result } = await withChromium(async (page) => {
  await page.addScriptTag({ content: code })
  return page.evaluate(() => window.proof.optionalParity())
})
const cases = result.map(({ name, bars, layout }) => ({
  name, bars, height: layout.totalHeight,
  hash: createHash("sha256").update(JSON.stringify(layout)).digest("hex"),
}))
if (mode === "--capture") {
  await writeFile(path, JSON.stringify({ chromium, cases }, null, 2), { flag: "wx" })
  console.log(`Captured ${cases.length} cases on Chromium ${chromium}`)
} else {
  const expected = JSON.parse(await readFile(path, "utf8"))
  assert.equal(chromium, expected.chromium)
  for (const [i, current] of cases.entries()) {
    assert.deepEqual(current, expected.cases[i], `${current.name}: geometry changed`)
  }
  assert.equal(cases.length, expected.cases.length)
  console.log(`${cases.length} Full, Compact and print cases matched exactly on Chromium ${chromium}`)
}
