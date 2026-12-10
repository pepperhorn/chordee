// Run against check-editor-browser.mjs --serve on port 5480.
import assert from "node:assert/strict"
import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { setTimeout } from "node:timers/promises"
import { runner } from "./chromium.mjs"

const origin = "http://localhost:5480"
const chart = "#chart-area .bar-group"
const scriptFont = "**/fonts/PetalumaScript.woff2"
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const proof = process.env.CHORDEE_BROWSER_PROOF
assert.ok(proof, "Set CHORDEE_BROWSER_PROOF to a fresh proof directory")

async function withPage(check, serviceWorkers = "block") {
  const context = await browser.newContext({ viewport: { width: 1280, height: 500 }, serviceWorkers })
  try {
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    await context.addInitScript(() => {
      const widths = []
      const loadStarts = []
      Reflect.set(window, "chordWidths", widths)
      Reflect.set(window, "chartFontLoadStarts", loadStarts)
      const { load } = FontFaceSet.prototype
      FontFaceSet.prototype.load = function (font, text) {
        if (font === "18px PetalumaScript") loadStarts.push(performance.now())
        return load.call(this, font, text)
      }
      for (const Canvas of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) {
        const { measureText } = Canvas.prototype
        Canvas.prototype.measureText = function (text) {
          const result = measureText.call(this, text)
          if (text === "Cm7") widths.push({ font: this.font, width: result.width, at: performance.now() })
          return result
        }
      }
    })
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    return await check(page, context)
  } finally {
    await context.close()
  }
}

async function score(page) {
  await page.locator(chart).first().waitFor()
  assert.equal(await page.locator(chart).count(), 16)
  const widths = await page.evaluate(() => Reflect.get(window, "chordWidths"))
  const width = widths.filter(({ font }) => font === "18px PetalumaScript").at(-1)?.width
  assert.ok(width, "The populated chart did not measure its sample chord")
  return width
}

async function recover(page) {
  await page.waitForFunction(() => Reflect.get(window, "chordWidths").some(({ font, width }) =>
    font === "18px PetalumaScript" && width === 34))
  assert.equal(await score(page), 34)
  return 34
}

function failedFont(kind) {
  return withPage(async (page, context) => {
    let fail = true
    await page.route(scriptFont, (route) => {
      if (!fail) return route.continue()
      return kind === "abort" ? route.abort("failed") : route.fulfill({ status: 404, headers: { "Cache-Control": "no-store" } })
    })
    await page.goto(origin, { waitUntil: "domcontentloaded" })
    const width = await score(page)
    assert.notEqual(width, 34)
    assert.equal(await page.evaluate(() => [...document.fonts].find((face) => face.family === "PetalumaScript")?.status), "error")
    fail = false
    await context.setOffline(true)
    await page.waitForFunction(() => navigator.onLine === false)
    await context.setOffline(false)
    await page.waitForFunction(() => navigator.onLine)
    return { bars: 16, fallbackWidth: width, onlineRetryWidth: await recover(page) }
  })
}

function stalledFont() {
  return withPage(async (page) => {
    const release = Promise.withResolvers()
    await page.route(scriptFont, async (route) => {
      await release.promise
      await route.continue()
    })
    try {
      await page.goto(origin, { waitUntil: "domcontentloaded" })
      const fallbackWidth = await score(page)
      const waitMs = await page.evaluate(() => {
        const [{ at }] = Reflect.get(window, "chordWidths").filter(({ font }) => font === "18px PetalumaScript")
        const [start] = Reflect.get(window, "chartFontLoadStarts")
        return Math.round(at - start)
      })
      assert.ok(waitMs >= 1400 && waitMs < 2200, `Fallback took ${waitMs}ms from font load to layout`)
      assert.notEqual(fallbackWidth, 34)
      release.resolve()
      return { bars: 16, waitMs, fallbackWidth, lateFontWidth: await recover(page) }
    } finally {
      release.resolve()
    }
  })
}

function secondFontStaysPending() {
  return withPage(async (page) => {
    await page.route("**/fonts/Petaluma.woff2", () => {})
    await page.route(scriptFont, async (route) => {
      await setTimeout(3000)
      await route.continue()
    })
    await page.goto(origin, { waitUntil: "domcontentloaded" })
    const fallbackWidth = await score(page)
    assert.notEqual(fallbackWidth, 34)

    await page.waitForFunction(() => [...document.fonts].some((face) =>
      face.family === "PetalumaScript" && face.status === "loaded"))
    const lateFontWidth = await recover(page)
    const otherFontStatus = await page.evaluate(() =>
      [...document.fonts].find((face) => face.family === "Petaluma")?.status)
    assert.equal(otherFontStatus, "loading")
    return { bars: 16, fallbackWidth, lateFontWidth, otherFontStatus }
  })
}

function coldFontOffline() {
  return withPage(async (page, context) => {
    const session = await context.newCDPSession(page)
    await session.send("Network.enable")
    await session.send("Network.setCacheDisabled", { cacheDisabled: true })
    await page.goto(origin)
    assert.equal(await score(page), 34)
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const cached = await page.evaluate(async () => {
      const cache = await caches.open("chordee-notation-fonts-v1")
      const url = "/fonts/PetalumaScript.woff2"
      await cache.delete(url)
      return !!await cache.match(url)
    })
    assert.equal(cached, false)
    await context.setOffline(true)
    await session.send("Network.emulateNetworkConditions", {
      offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0,
    })
    await page.reload({ waitUntil: "domcontentloaded" })
    const fallbackWidth = await score(page)
    assert.notEqual(fallbackWidth, 34)
    const offline = await page.evaluate(async () => ({
      controlled: !!navigator.serviceWorker.controller,
      networkUnreachable: await fetch("/font-recovery-network-probe", { cache: "no-store" }).then(() => false, () => true),
      status: [...document.fonts].find((face) => face.family === "PetalumaScript")?.status,
    }))
    assert.deepEqual(offline, { controlled: true, networkUnreachable: true, status: "error" })
    return { ...offline, bars: 16, cached, fallbackWidth }
  }, "allow")
}

function swapFont() {
  return withPage(async (page) => {
    const release = Promise.withResolvers()
    await page.route("**/fonts/BravuraText.woff2", async (route) => {
      await release.promise
      await route.continue()
    })
    try {
      await page.goto(origin)
      await score(page)
      await page.getByRole("tab", { name: "Layout", exact: true }).click()
      await page.locator("#chart-area .slot-hit-area").nth(36).click()
      const before = await page.evaluate(() => {
        const container = document.querySelector(".chart-container")
        const svg = document.querySelector("#chart-area")
        const selected = () => svg.querySelector(".slot-group--selected")?.getAttribute("data-slot-id")
        const geometry = () => [...svg.querySelectorAll(".slot-hit-area")].map((slot) => slot.getAttribute("width")).join(",")
        container.scrollTop = 250
        let detached = false
        new MutationObserver(() => { detached ||= !svg.isConnected }).observe(container, { childList: true, subtree: true })
        const state = () => ({ scroll: container.scrollTop, slot: selected(), geometry: geometry(), sameSvg: svg === document.querySelector("#chart-area"), detached })
        Reflect.set(window, "fontSwapState", state)
        return state()
      })
      assert.equal(before.scroll, 250)
      assert.ok(before.slot)
      const requested = page.waitForRequest("**/fonts/BravuraText.woff2")
      await page.getByRole("combobox", { name: "Chord", exact: true }).click()
      await page.getByRole("option", { name: "Bravura Text", exact: true }).click()
      await requested
      const held = await page.evaluate(() => Reflect.get(window, "fontSwapState")())
      assert.deepEqual(held, before)
      release.resolve()
      await page.waitForFunction((geometry) => Reflect.get(window, "fontSwapState")().geometry !== geometry, before.geometry)
      const after = await page.evaluate(() => Reflect.get(window, "fontSwapState")())
      assert.equal(after.scroll, before.scroll)
      assert.equal(after.slot, before.slot)
      assert.equal(after.sameSvg, true)
      assert.equal(after.detached, false)
      return { scrollBefore: before.scroll, scrollWhileHeld: held.scroll, scrollAfter: after.scroll,
        selectionPreserved: true, sameSvg: true, geometryChangedAfterLoad: true }
    } finally {
      release.resolve()
    }
  })
}

try {
  const evidence = {
    chromium: browser.version(), abort: await failedFont("abort"), notFound: await failedFont("404"),
    stall: await stalledFont(), secondFontPending: await secondFontStaysPending(),
    offline: await coldFontOffline(), swap: await swapFont(),
  }
  await mkdir(proof, { recursive: true })
  await writeFile(join(proof, "font-recovery.json"), JSON.stringify(evidence, null, 2) + "\n")
  console.log(JSON.stringify(evidence, null, 2))
} finally {
  await browser.close()
}
