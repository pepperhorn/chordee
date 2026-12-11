// Run against dev previews with CHORDEE_BROWSER_MODULES set as in check-editor-browser.md.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFile } from "node:fs/promises"
import { runner } from "./layout-parity/chromium.mjs"

const origin = process.env.CHORDEE_BROWSER_ORIGIN ?? "http://localhost:5530"
const main = process.env.CHORDEE_MAIN_ORIGIN ?? "http://localhost:5531"
const eps = 0.05
const button = (scope, name) => scope.getByRole("button", { name, exact: true })
const score = (page) => page.locator("#chart-area")
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const failures = []
const evidence = []

async function check(host, width, run) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: 844 },
    deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
  })
  try {
    await context.route("**/*", (route) => new URL(route.request().url()).origin === host ? route.continue() : route.abort())
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    await page.goto(host)
    await score(page).locator(".bar-group").first().waitFor()
    await run(page)
  } finally {
    await context.close()
  }
}

async function importFixture(page, name, mobile) {
  const data = await page.evaluate(async (name) => {
    if (name === "meter") {
      const { meterSpacingFixture } = await import("/src/lib/layout/parity/barsPerLineFixture.ts")
      return meterSpacingFixture()
    }
    const { layoutFixtures } = await import("/src/lib/layout/parity/fixtures.ts")
    const chart = layoutFixtures()[name]
    chart.meta.title = name
    return chart
  }, name)
  if (mobile) await button(page, "Editor menu").tap()
  const choose = page.waitForEvent("filechooser")
  await button(page, "Import").click()
  await (await choose).setFiles({ name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByRole("img", { name: `Chord chart: ${data.meta.title}`, exact: true }).waitFor()
  if (mobile && await button(page, "Import").isVisible()) await button(page, "Editor menu").tap()
  await score(page).locator(".bar-group").first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

async function geometry(page) {
  return score(page).evaluate((svg) => {
    const chart = svg.closest(".chart-container")
    const frame = chart.getBoundingClientRect()
    const context = document.createElement("canvas").getContext("2d")
    const rect = (el) => el.getBoundingClientRect()
    const ink = (el) => {
      const { fontSize, fontWeight, fontFamily, textAnchor } = getComputedStyle(el)
      context.font = `${fontWeight} ${fontSize} ${fontFamily}`
      const m = context.measureText(el.textContent)
      const { a, d, e } = el.getScreenCTM()
      const x = Number(el.getAttribute("x")) - (textAnchor === "middle" ? m.width / 2 : 0)
      return { left: (x - m.actualBoundingBoxLeft) * a + e, right: (x + m.actualBoundingBoxRight) * a + e, a, d }
    }
    const lines = [...svg.querySelectorAll(".chart-line")]
    const i = lines.findIndex((line) => line.querySelector(".bar-group"))
    const line = lines[i]
    const { a: scale, d: scaleY } = line.getScreenCTM()
    const bar = line.querySelector(".bar-group")
    const slots = (beat) => [...beat.querySelectorAll(".slot-group")]
    const hit = (slot) => slot.querySelector(".slot-hit-area")
    const left = (slot) => rect(hit(slot)).left + 2 * scale
    const right = (slot) => rect(hit(slot)).right - 2 * scale
    const boxes = []
    const chords = []
    const lyrics = []
    for (const beat of bar.querySelectorAll(".beat-group")) {
      for (const slot of slots(beat)) {
        for (const glyph of slot.querySelectorAll(".chord-symbol, .nashville-number")) {
          const bound = ink(glyph)
          chords.push({ ...bound, lane: glyph.classList.contains("nashville-number--secondary") ? "secondary" : "primary" })
          boxes.push(bound.left - left(slot), right(slot) - bound.right)
        }
      }
      const lyric = beat.querySelector(".beat-lyric-text")
      if (!lyric) continue
      const spans = [...lyric.querySelectorAll("tspan")]
      const items = (spans.length ? spans : [lyric]).filter((el) => el.textContent.trim())
      lyrics.push({
        beat: [left(slots(beat)[0]), right(slots(beat).at(-1))],
        items: items.map((el) => ({ ...ink(el), top: rect(el).top, bottom: rect(el).bottom, text: el.textContent })),
      })
    }
    const primary = chords.filter(({ lane }) => lane === "primary")
    const chordGap = Math.min(...primary.slice(1).map(({ left }, i) => left - primary[i].right))
    const [lyric] = lyrics
    const lyricGap = Math.min(...lyric.items.map(({ left, right }) => Math.min(left - lyric.beat[0], lyric.beat[1] - right)))
    const next = lines[i + 1]
    const painted = [...line.querySelectorAll("text, path, line, polygon, rect")].filter((el) => el.getAttribute("fill") !== "transparent")
    const overflowInk = painted.flatMap((el) => {
      const box = el.matches("text:not(:has(tspan))") ? ink(el) : rect(el)
      return box.left < frame.left - 0.05 || box.right > frame.right + 0.05
        ? [{ part: el.getAttribute("class"), text: el.textContent, left: box.left - frame.left, right: box.right - frame.right }] : []
    })
    return {
      scale, scaleY, squeeze: Math.min(...chords.map(({ a, d }) => a / d)),
      chordGap, slotClearance: Math.min(...boxes),
      lyricGap, lyricLines: lyric.items.map(({ text }) => text),
      lyricLineGap: lyric.items.slice(1).map(({ top }, i) => top - lyric.items[i].bottom),
      nextGap: rect(next).top - rect(line).bottom, nextScale: next.getScreenCTM().a,
      overflow: chart.scrollWidth - chart.clientWidth,
      svgOverflow: Math.max(rect(svg).right - frame.right, frame.left - rect(svg).left),
      overflowInk,
    }
  })
}

async function editScaledSystem(page, name) {
  const firstBar = score(page).locator(".bar-group").first()
  const selector = name === "dense-nashville" ? ".nashville-number--primary" : ".chord-symbol"
  const edits = []
  for (const index of [0, 1]) {
    const chord = firstBar.locator(selector).nth(index)
    const id = await chord.locator("..").getAttribute("data-slot-id")
    await chord.tap()
    assert.equal(await score(page).locator(".slot-group--selected").getAttribute("data-slot-id"), id)
    const overlay = page.locator(".chord-input-inline")
    const field = overlay.getByRole("textbox", { name: "Chord input" })
    assert.equal(await overlay.getAttribute("data-slot-id"), id)
    const [input, glyph] = await Promise.all([field.boundingBox(), chord.boundingBox()])
    const dx = input.x + input.width / 2 - glyph.x - glyph.width / 2
    const dy = input.y - glyph.y
    const fontSize = await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    assert.ok(Math.abs(dx) <= 2 && Math.abs(dy) <= 2 + eps, `${id}: input offset ${dx}, ${dy}`)
    assert.ok(fontSize >= 16)
    assert.equal(await page.locator(".chart-container").evaluate((el) => el.scrollWidth - el.clientWidth), 0)
    edits.push({ dx, dy, fontSize })
  }
  const field = page.getByRole("textbox", { name: "Chord input" })
  const chord = name === "dense-nashville" ? "2m7" : "Dm7"
  await field.fill(chord)
  await field.press("Enter")
  assert.equal(await firstBar.locator(selector).nth(1).textContent(), chord)
  return edits
}

async function checkZoom(page, label, factor) {
  await button(page, "Editor menu").tap()
  await button(page, label).tap()
  await button(page, "Editor menu").tap()
  const container = page.locator(".chart-container")
  assert.equal(await container.getAttribute("data-zoom"), String(factor))
  const { overflow, svgOverflow } = await geometry(page)
  assert.equal(overflow, 0)
  assert.ok(svgOverflow <= eps)
  return { factor, overflow, svgOverflow }
}

async function pdfBytes(host, name) {
  let bytes
  await check(host, 1280, async (page) => {
    await page.clock.setFixedTime(new Date("2026-12-11T00:00:00Z"))
    if (name === "meter") await importFixture(page, name, false)
    await button(page, "Export PDF").click()
    const dialog = page.getByRole("dialog", { name: "Export PDF" })
    await dialog.locator(".preview-page-badge").first().waitFor()
    const pending = page.waitForEvent("download", { timeout: 30000 })
    await button(dialog, "Download PDF").click()
    bytes = await readFile(await (await pending).path())
  })
  return bytes
}

try {
  if (process.argv.includes("--pdf")) {
    for (const name of ["autumn", "meter"]) {
      const before = await pdfBytes(main, name)
      const after = await pdfBytes(origin, name)
      assert.equal(before.compare(after), 0, `${name} PDF bytes`)
      console.log(`${name}: ${after.length} bytes, SHA-256 ${createHash("sha256").update(after).digest("hex")}`)
    }
  } else {
    for (const width of [320, 390]) {
      for (const name of ["dense-chords", "dense-both", "dense-nashville"]) {
        await check(origin, width, async (page) => {
          await importFixture(page, name, true)
          const result = await geometry(page)
          const item = { width, name, ...result }
          evidence.push(item)
          const label = `${name} at ${width}px`
          try {
            assert.ok(result.chordGap >= -eps && result.slotClearance >= -eps, `${label}: chord gap ${result.chordGap}, slot clearance ${result.slotClearance}`)
            assert.equal(result.overflow, 0, label)
            assert.ok(result.svgOverflow <= eps, label)
            assert.deepEqual(result.overflowInk, [], `${label}: ink outside the chart`)
            assert.ok(result.lyricLines.length > 1 && result.lyricGap >= -eps && result.lyricLineGap.every((gap) => gap >= -eps), label)
            assert.equal(result.lyricLines.join(" ").trim().replace(/\s+/g, " "), "When the evening falls")
            assert.ok(result.nextGap >= -eps && Math.abs(result.nextScale - 1) < eps, label)
            assert.ok(result.squeeze >= 0.75 - 1e-6 && result.squeeze <= 1 + 1e-6, label)
            assert.ok(Math.abs(result.scale - result.scaleY) < 1e-6, label)
            if (width === 390) {
              assert.equal(result.scale, 1, label)
            } else {
              assert.ok(result.scale > 0 && result.scale < 1, label)
              assert.ok(Math.abs(result.squeeze - 0.75) < 1e-6, label)
              item.edits = await editScaledSystem(page, name)
            }
            if (width === 320 && name === "dense-chords") {
              // Leave the two-chord fixture in its original state for zoom.
              await button(page, "Editor menu").tap()
              await button(page, "Undo").tap()
              if (await button(page, "Undo").isVisible()) await button(page, "Editor menu").tap()
              item.zoom = [
                await checkZoom(page, "Zoom Out", 90),
                await checkZoom(page, "Zoom In", 100),
                await checkZoom(page, "Zoom In", 110),
              ]
            }
          } catch (error) {
            failures.push(`${label}: ${error.message}`)
          }
        })
      }
    }
    await check(origin, 320, async (page) => {
      await importFixture(page, "dense-chords", true)
      await page.setViewportSize({ width: 180, height: 844 })
      await page.waitForFunction(() => document.querySelector("#chart-area")?.width.baseVal.value === 180)
      const result = await geometry(page)
      evidence.push({ width: 180, name: "dense-chords", ...result })
      try {
        assert.ok(result.scale > 0 && result.scale < 0.5, "180px system scale")
        assert.ok(result.chordGap >= 0 && result.overflow === 0 && result.svgOverflow <= eps, "180px fit")
      } catch (error) {
        failures.push(error.message)
      }
    })
    console.log(JSON.stringify({ chromium: browser.version(), evidence, failures }, null, 2))
    assert.deepEqual(failures, [])
  }
} finally {
  await browser.close()
}
