// Run against a local build served by scripts/check-editor-browser.mjs --serve on port 5480.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { runner } from "./chromium.mjs"

const { chromium } = runner("playwright")
const origin = "http://localhost:5480"
const baseline = process.argv.includes("--baseline")
const out = process.env.CHORDEE_BROWSER_PROOF
assert.ok(out, "Set CHORDEE_BROWSER_PROOF to a fresh proof directory")
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const evidence = { chromium: browser.version(), viewports: [] }
const button = (scope, name) => scope.getByRole("button", { name, exact: true })
const sample = (page) => page.getByRole("img", { name: "Chord chart: Autumn Leaves" })

async function newPage(width) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 800 },
    deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile, serviceWorkers: "block",
  })
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  await page.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  return page
}

async function fontGate() {
  const page = await newPage(1280)
  const release = Promise.withResolvers()
  await page.route("**/fonts/PetalumaScript.woff2", async (route) => {
    await release.promise
    await route.continue()
  })
  await page.addInitScript(() => {
    const reads = []
    window.fontGate = { reads, firstPaint: null }
    for (const canvas of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
      const { measureText } = canvas.prototype
      canvas.prototype.measureText = function (text) {
        const metrics = measureText.call(this, text)
        if (this.font === "18px PetalumaScript" && text === "Cm7") {
          reads.push({ width: metrics.width, ready: document.fonts.check(this.font, text), canvas: canvas.name })
        }
        return metrics
      }
    }
    new MutationObserver(() => {
      if (!window.fontGate.firstPaint && document.querySelector("#chart-area .bar-group")) {
        window.fontGate.firstPaint = { ready: document.fonts.check("18px PetalumaScript", "Cm7"), reads: reads.slice() }
      }
    }).observe(document, { childList: true, subtree: true })
  })
  try {
    const fontRequested = page.waitForRequest("**/fonts/PetalumaScript.woff2")
    await page.goto(origin, { waitUntil: "domcontentloaded" })
    await fontRequested
    if (baseline) await sample(page).waitFor()
    const whileHeld = await page.evaluate(() => ({
      bars: document.querySelectorAll("#chart-area .bar-group").length,
      ...window.fontGate,
    }))
    assert.equal(whileHeld.bars, baseline ? 16 : 0)
    assert.equal(whileHeld.reads.some(({ ready }) => !ready), baseline)
    release.resolve()
    await sample(page).waitFor()
    await page.waitForFunction(() => window.fontGate.firstPaint !== null)
    await page.evaluate(() => document.fonts.ready.then(() => true))
    const loaded = await page.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d")
      ctx.font = "18px PetalumaScript"
      return { ...structuredClone(window.fontGate), loadedWidth: ctx.measureText("Cm7").width }
    })
    assert.equal(loaded.firstPaint.ready, !baseline)
    assert.equal(loaded.loadedWidth, 34)
    if (baseline) assert.ok(Math.abs(loaded.firstPaint.reads[0].width - 35.01) < 0.01)
    else assert.ok(loaded.firstPaint.reads.some(({ width, ready }) => width === 34 && ready))
    return { whileHeld, ...loaded }
  } finally {
    release.resolve()
    await page.context().close()
  }
}

async function editor(width) {
  const page = await newPage(width)
  const mobile = width < 768
  try {
    await page.addInitScript(() => {
      const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
      host.exportSvgs = []
      const create = URL.createObjectURL.bind(URL)
      URL.createObjectURL = (blob) => {
        if (blob.type === "image/svg+xml;charset=utf-8") host.exportSvgs.push(blob.text())
        return create(blob)
      }
    })
    await page.goto(origin)
    const score = sample(page)
    await score.waitFor()
    const bars = await score.locator(".bar-group").evaluateAll((groups) => groups.map((group) => group.dataset.measureId))
    assert.equal(bars.length, 16)
    const first = score.locator(".slot-group").first()
    const hit = first.locator(".slot-hit-area")
    const chord = first.locator(".chord-symbol")
    const firstText = async () => (await chord.textContent()).trim()
    const original = await firstText()
    assert.equal(original, "Cm7")
    if (mobile) await hit.tap()
    else await hit.click()
    await first.and(score.locator(".slot-group--selected")).waitFor()
    if (mobile) {
      const tools = page.locator(".mobile-keyboard")
      await button(tools, "C").tap()
      await button(tools.getByRole("group", { name: "Chord builder", exact: true }), "maj").tap()
    } else {
      const field = page.locator(".chord-input-inline").getByRole("textbox", { name: "Chord input" })
      await field.fill("Cmaj7")
      await field.press("Enter")
    }
    const revised = await firstText()
    assert.equal(revised, "Cmaj7")
    if (mobile) await button(page, "Editor menu").tap()
    await button(page, "Undo").click()
    const restored = await firstText()
    assert.equal(restored, original)
    if (mobile && !await button(page, "Export PDF").isVisible()) await button(page, "Editor menu").tap()
    await button(page, "Export PDF").click()
    const dialog = page.getByRole("dialog", { name: "Export PDF" })
    await dialog.locator(".preview-page-badge").first().waitFor()
    const previewPages = await dialog.locator(".preview-page").count()
    const pending = page.waitForEvent("download", { timeout: 30000 })
    await button(dialog, "Download PDF").click()
    const download = await pending
    const file = join(out, `${width}-autumn-leaves.pdf`)
    assert.equal(await download.failure(), null)
    await download.saveAs(file)
    const counts = execFileSync("pdfinfo", [file], { encoding: "utf8" })
    const pages = Number(counts.match(/^Pages:\s+(\d+)/m)?.[1])
    assert.equal(pages, previewPages)
    const lines = await page.evaluate(async (barIds) => {
      const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
      const pages = await Promise.all(host.exportSvgs)
      return pages.map((svg) => {
        const doc = new DOMParser().parseFromString(svg, "image/svg+xml")
        return [...doc.querySelectorAll(".pdf-page-body .chart-line")].flatMap((line) => {
          const bars = [...line.querySelectorAll(".bar-group")].map((bar) => barIds.indexOf(bar.dataset.measureId) + 1)
          return bars.length ? [bars] : []
        })
      })
    }, bars)
    assert.equal(lines.length, pages)
    assert.deepEqual(lines.flat(2), Array.from({ length: 16 }, (_, i) => i + 1))
    return { width, original, selected: true, revised, restored, previewPages, pages, lines }
  } finally {
    await page.context().close()
  }
}

try {
  evidence.font = await fontGate()
  for (const width of [390, 1280]) evidence.viewports.push(await editor(width))
  if (!baseline) {
    const before = JSON.parse(await readFile(process.env.CHORDEE_BASE_EDITOR_PROOF, "utf8"))
    assert.deepEqual(evidence.viewports, before.viewports)
  }
  await writeFile(join(out, "editor.json"), JSON.stringify(evidence, null, 2) + "\n")
  console.log(JSON.stringify(evidence, null, 2))
} finally {
  await browser.close()
}
