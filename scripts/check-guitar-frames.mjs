// Run with the dev server on port 5560 and the browser runner from check-editor-browser.md.
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { mkdir, writeFile } from "node:fs/promises"
import { INSTRUMENTS, lookupGuitarChord, positionToMidi } from "@pepperhorn/chordl-guitar"

const require = createRequire(`${process.env.CHORDEE_BROWSER_MODULES}/package.json`)
const { chromium } = require("playwright")
const origin = "http://localhost:5560"
const out = process.env.CHORDEE_BROWSER_PROOF ?? "/tmp/chordee-0036-proof"
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const reports = { sizes: [], auditions: [] }
const guitar = "electric_guitar_jazz"
const bass = "acoustic_bass"
const expectedOrder = ["G6", "F7", "F#dim", "Bm7b5/F", "Bbmaj7", "Bm7", "Cmaj7", "D7", "Em7", "Am7"]
const button = (page, name) => page.getByRole("button", { name, exact: true })
const strip = (page) => page.locator(".chart-container > .guitar-frame-strip:visible")
const tile = (page, label) => strip(page).locator(`.guitar-frame-tile[data-frame-label="${label}"]`)
const number = (page, label) => tile(page, label).locator(".guitar-frame-position").innerText()

async function ready(page, label) {
  await tile(page, label).locator('[data-chordl-state="ready"] svg').waitFor()
}

async function compareSampler(page, stage, label, lookup, bassMidi, useBass = true) {
  await ready(page, label)
  const index = Number((await number(page, label)).split("/")[0]) - 1
  const position = lookupGuitarChord(lookup).positions[index]
  const strings = positionToMidi(position, INSTRUMENTS.guitar.openMidi)
  const want = [[useBass ? bass : guitar, bassMidi], ...strings.map((note) => [guitar, note])]
  await page.waitForFunction((length) => window.sampler.notes.length >= length, want.length)
  const notes = await page.evaluate(() => window.sampler.notes.splice(0))
  assert.deepEqual(notes, want, stage)
  reports.auditions.push({ stage, label, index: index + 1, notes })
}

async function setup(width, withEdges = false) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: 2, serviceWorkers: "block",
  })
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin && !["fonts.googleapis.com", "fonts.gstatic.com"].includes(url.hostname)) return route.abort()
    if (!url.pathname.endsWith("/smplr.js")) return route.continue()
    return route.fulfill({ contentType: "application/javascript", body: `
      export class Soundfont {
        constructor(_context, { instrument }) { this.instrument = instrument; this.load = window.sampler.loaded.then(() => this); }
        start({ note }) { window.sampler.notes.push([this.instrument, note]); }
        stop() { window.sampler.stops++; }
      }
    ` })
  })
  await context.addInitScript(() => {
    const sampler = window.sampler = { notes: [], stops: 0 }
    sampler.loaded = new Promise((resolve) => { sampler.release = resolve })
    window.AudioContext = class { state = "running"; currentTime = 0 }
  })
  const page = await context.newPage()
  const errors = []
  page.on("pageerror", ({ message }) => errors.push(message))
  await page.goto(origin)
  await page.getByRole("img", { name: "Chord chart: Autumn Leaves" }).waitFor()
  await page.evaluate(async (withEdges) => {
    const { aprilShowers } = await import("/scripts/fixtures/april-showers.ts")
    window.chartStore = (await import("/src/lib/store.ts")).useChartStore
    window.playbackStore = (await import("/src/lib/plugins/playback/playback-store.ts")).usePlaybackStore
    window.playbackStore.setState({ listenMode: false, instrument: "piano" })
    const chart = aprilShowers(true, withEdges)
    if (withEdges) chart.sections[0].measures[1].beats[1].slots[0].chord = { root: "D", quality: "maj", bass: "F#" }
    window.chartStore.getState().openLocalDocument(chart)
  }, withEdges)
  await page.getByRole("img", { name: "Chord chart: April Showers" }).waitFor()
  assert.equal(await strip(page).count(), 0)
  if (mobile) await button(page, "Editor menu").click()
  else await button(page, "View options").click()
  await button(page, "Guitar frames").click()
  if (mobile) await button(page, "Editor menu").click()
  else await page.keyboard.press("Escape")
  await ready(page, "G6")
  return { page, context, errors }
}

async function checkSizes(width) {
  const { page, context, errors } = await setup(width)
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") {
      if (width < 768) await button(page, "Editor menu").click()
      await button(page, "Theme").click()
      if (width < 768) await button(page, "Editor menu").click()
    }
    await ready(page, "G6")
    await page.waitForFunction(() => !document.querySelector('.guitar-frame-strip:not(.hidden) .bc-guitar-chord[data-chordl-state="loading"]'))
    const evidence = await strip(page).evaluate((node) => {
      const parent = node.closest(".chart-container")
      const bounds = node.getBoundingClientRect()
      const tiles = Array.from(node.children)
      return {
        labels: tiles.map((tile) => tile.dataset.frameLabel),
        strip: [node.clientWidth, node.scrollWidth],
        parent: [parent.clientWidth, parent.scrollWidth],
        right: bounds.right,
        furthestTile: Math.max(...tiles.map((tile) => tile.getBoundingClientRect().right)),
        rows: new Set(tiles.map((tile) => tile.getBoundingClientRect().top)).size,
        tileBackground: getComputedStyle(tiles[0]).backgroundColor,
      }
    })
    assert.deepEqual(evidence.labels, expectedOrder)
    assert.equal(evidence.strip[0], evidence.strip[1])
    assert.ok(evidence.furthestTile <= evidence.right)
    assert.equal(evidence.tileBackground, theme === "dark" ? "rgb(30, 30, 46)" : "rgb(255, 255, 255)")
    const path = `${out}/april-${width}-${theme}.png`
    await strip(page).screenshot({ path })
    reports.sizes.push({ width, theme, ...evidence, path })
  }
  await button(page, "Compact").click()
  for (const style of ["compact", "stock"]) {
    await page.getByLabel("Chord symbols").selectOption(style)
    await page.locator(".chart-screen-compact svg").waitFor()
    assert.deepEqual(await strip(page).locator(".guitar-frame-tile").evaluateAll((tiles) => tiles.map((tile) => tile.dataset.frameLabel)), expectedOrder)
  }
  assert.deepEqual(errors, [])
  await context.close()
}

async function checkPlaybackAndFiles() {
  const { page, context, errors } = await setup(390, true)
  const g6 = tile(page, "G6")
  const f7 = tile(page, "F7")
  const trueSlash = tile(page, "D/F#")
  const fallback = tile(page, "Bm7b5/F")
  const cycleCount = Number((await number(page, "G6")).split("/")[1])
  await g6.tap()
  await f7.tap()
  assert.deepEqual(await page.evaluate(() => window.sampler.notes), [])
  await page.evaluate(() => window.sampler.release())
  await compareSampler(page, "latest frame after cold load", "F7", "F7", 41)
  await compareFrameNumber(page, "G6", 2)
  for (let index = 2; index <= cycleCount; index++) {
    await g6.tap()
    await compareFrameNumber(page, "G6", index % cycleCount + 1)
    await compareSampler(page, "tap through wrap", "G6", "G6", 43)
  }

  await trueSlash.tap()
  await compareSampler(page, "library slash frame", "D/F#", "D/F#", 42)
  assert.equal(await trueSlash.locator(".guitar-frame-bass").count(), 0)
  await fallback.tap()
  await compareSampler(page, "slash fallback", "Bm7b5/F", "Bm7b5", 41)
  assert.equal(await fallback.locator(".guitar-frame-bass").innerText(), "/F")
  const missing = tile(page, "G7#11/Db")
  assert.match(await missing.innerText(), /No shape/)
  assert.equal(await missing.evaluate((node) => node.tagName), "DIV")

  await page.evaluate(() => window.playbackStore.setState({ instrument: "guitar", listenMode: true }))
  const hit = (bar) => page.locator(`.slot-group[data-slot-id="april-bar-${bar}-beat-1-slot"] .slot-hit-area`).first()
  await g6.tap()
  await compareSampler(page, "choose shape for repeated bar", "G6", "G6", 43)
  await hit(1).tap({ force: true })
  await compareSampler(page, "first G6 bar", "G6", "G6", 43)
  await hit(8).tap({ force: true })
  await compareSampler(page, "second G6 bar", "G6", "G6", 43)
  await compareFrameNumber(page, "G6", 2)
  await page.getByRole("button", { name: "Replay chord", exact: true }).tap()
  await compareFrameNumber(page, "G6", 3)
  await compareSampler(page, "replay advances displayed G6", "G6", "G6", 43)

  await page.evaluate(() => window.playbackStore.setState({ listenMode: false, useBass: false }))
  const buttons = await strip(page).getByRole("button").all()
  await g6.focus()
  for (const frameButton of buttons.slice(1)) {
    await page.keyboard.press("Tab")
    assert.equal(await frameButton.evaluate((element) => element === document.activeElement), true)
  }
  await f7.focus()
  await page.keyboard.press("Enter")
  await compareSampler(page, "Enter on F7 with Bass off", "F7", "F7", 53, false)
  await page.keyboard.press("Space")
  await compareSampler(page, "Space on F7 with Bass off", "F7", "F7", 53, false)

  await button(page, "Editor menu").click()
  const jsonDownload = page.waitForEvent("download")
  await button(page, "Export JSON").click()
  const jsonPath = `${out}/april-frames.json`
  await (await jsonDownload).saveAs(jsonPath)
  await page.reload()
  await page.getByRole("img", { name: "Chord chart: Autumn Leaves" }).waitFor()
  await button(page, "Editor menu").click()
  const chooser = page.waitForEvent("filechooser")
  await button(page, "Import").click()
  await (await chooser).setFiles(jsonPath)
  await button(page, "Editor menu").click()
  await ready(page, "G6")
  await compareFrameNumber(page, "G6", 3)

  await page.emulateMedia({ media: "print" })
  await tile(page, "G6").locator('[data-chordl-state="ready"] svg').waitFor()
  assert.equal(await tile(page, "G6").evaluate((node) => node.classList.contains("break-inside-avoid")), true)
  await page.emulateMedia({ media: "screen" })
  if (!await button(page, "Export PDF").isVisible()) await button(page, "Editor menu").click()
  await button(page, "Export PDF").click()
  const preview = page.locator(".preview-page").first()
  await preview.locator('.pdf-guitar-frame[data-frame-label="G6"] svg').waitFor()
  const fingers = (node) => [...node.querySelectorAll("circle.finger")].map((finger) => [finger.getAttribute("class"), finger.getAttribute("cx"), finger.getAttribute("cy")])
  const printed = preview.locator('.pdf-guitar-frame[data-frame-label="G6"] svg')
  const printedFingers = await printed.evaluate(fingers)
  assert.ok(printedFingers.length)
  assert.deepEqual(printedFingers, await g6.locator("svg").evaluate(fingers))
  await preview.screenshot({ path: `${out}/april-pdf-preview.png` })
  const download = page.waitForEvent("download")
  await button(page, "Download PDF").click()
  await (await download).saveAs(`${out}/april-guitar-frames.pdf`)
  assert.deepEqual(errors, [])
  await context.close()
}

async function compareFrameNumber(page, label, position) {
  await page.waitForFunction(({ label, position }) => {
    const tile = document.querySelector(`.chart-container > .guitar-frame-strip:not(.hidden) [data-frame-label="${label}"]`)
    return Number(tile?.querySelector(".guitar-frame-position")?.textContent.split("/")[0]) === position
  }, { label, position })
  assert.equal(Number((await number(page, label)).split("/")[0]), position)
}

try {
  for (const width of [320, 390, 1280]) await checkSizes(width)
  await checkPlaybackAndFiles()
  await writeFile(`${out}/browser-evidence.json`, JSON.stringify(reports, null, 2))
  console.log(`${reports.sizes.length} width/theme checks and ${reports.auditions.length} sampler checks passed.`)
} finally {
  await browser.close()
}
