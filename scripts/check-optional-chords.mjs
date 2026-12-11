// Run against the 5450 dev preview, with the optional Playwright runner installed.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserScript, runner } from "./layout-parity/chromium.mjs"

const live = process.env.CHORDEE_BROWSER_ORIGIN ?? "http://localhost:5450"
const main = process.env.CHORDEE_MAIN_ORIGIN ?? "http://localhost:5451"
const candidate = process.env.CHORDEE_BUILD_ORIGIN ?? "http://localhost:5452"
const proof = process.env.CHORDEE_BROWSER_PROOF ?? "/tmp/chordee-0025-proof"
const clock = new Date("2026-12-11T00:00:00Z")
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const fixtureCode = await browserScript("scripts/fixtures/april-showers.ts", "fixtures")
const button = (page, name) => page.getByRole("button", { name, exact: true })
const score = (page) => page.locator("#chart-area")
const slotId = (bar, beat) => `april-bar-${bar}-beat-${beat}-slot`
const slotNode = (page, bar, beat) => score(page).locator(`.slot-group[data-slot-id="${slotId(bar, beat)}"]`)
const alternate = (page, bar, beat) => score(page).locator(`.optional-chord[data-slot-id="${slotId(bar, beat)}"]`)
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex")
const evidence = { chromium: browser.version(), views: {} }
await mkdir(proof, { recursive: true })

async function session(origin, width, run, { share, audio = false } = {}) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 800 }, deviceScaleFactor: 2,
    isMobile: mobile, hasTouch: mobile, serviceWorkers: "block", bypassCSP: true,
  })
  const errors = []
  try {
    await context.addInitScript((audio) => {
      if (audio) {
        window.notes = []
        window.AudioContext = class { state = "running"; currentTime = 0 }
      }
    }, audio)
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url())
      if (url.origin === origin) {
        if (audio && url.pathname.endsWith("/smplr.js")) {
          return route.fulfill({ contentType: "application/javascript", body: `
            export class Soundfont {
              constructor(_, {instrument}) { this.instrument = instrument; this.load = Promise.resolve(this) }
              start({note}) { window.notes.push([this.instrument, note]) }
              stop() {}
            }
          ` })
        }
        return route.continue()
      }
      if (share && url.origin === "https://apps.pepperhorn.com" && url.pathname === "/items/shortcoder") {
        const headers = { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, OPTIONS",
          "access-control-allow-headers": "content-type" }
        const method = route.request().method()
        if (method === "OPTIONS") return route.fulfill({ status: 204, headers })
        if (method === "GET") return route.fulfill({ headers,
          json: { data: [{ id: "fixture", code: "readonly", visibility_at_create: "public", anonymous_payload: share }] } })
      }
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on("pageerror", (error) => { errors.push(error.message) })
    await page.clock.setFixedTime(clock)
    await page.goto(share ? `${origin}/c/readonly` : origin)
    await ready(page, share?.meta.title ?? "Autumn Leaves")
    await run(page)
    assert.deepEqual(errors, [])
  } finally {
    await context.close()
  }
}

async function ready(page, title) {
  await score(page).locator(".bar-group").first().waitFor()
  await page.getByRole("img", { name: `Chord chart: ${title}`, exact: true }).waitFor()
  await page.evaluate(() => document.fonts.ready)
}

async function menuClick(page, label) {
  if (!await button(page, label).isVisible() && await button(page, "Editor menu").isVisible()) {
    await button(page, "Editor menu").click()
  }
  await button(page, label).click()
}

async function closeMenu(page) {
  if (await button(page, "Editor menu").isVisible() && await button(page, "Import").isVisible()) {
    await button(page, "Editor menu").click()
  }
}

async function fixture(page, optional, edges) {
  await page.addScriptTag({ content: fixtureCode })
  return page.evaluate(([optional, edges]) => window.fixtures.aprilShowers(optional, edges), [optional, edges])
}

async function upload(page, data) {
  const event = page.waitForEvent("filechooser")
  await menuClick(page, "Import")
  await (await event).setFiles({
    name: "april-showers.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
  })
  await ready(page, data.meta.title)
  const optionalCount = primarySlots(data).filter(({ optional }) => optional).length
  await page.waitForFunction((count) => document.querySelectorAll("#chart-area .optional-chord").length === count, optionalCount)
  await closeMenu(page)
}

function primarySlots(chart) {
  return chart.sections.flatMap(({ measures }) => measures.flatMap(({ beats }) => beats.flatMap(({ slots }) => slots)))
}

async function download(page, label, filename, scope = page) {
  const event = page.waitForEvent("download", { timeout: 30000 })
  if (page === scope) await menuClick(page, label)
  else await button(scope, label).click()
  const file = join(proof, filename)
  await (await event).saveAs(file)
  return readFile(file)
}

async function geometry(root) {
  return root.evaluate((svg) => {
    const ctx = document.createElement("canvas").getContext("2d")
    const ink = (text) => {
      const style = getComputedStyle(text)
      ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      ctx.textAlign = style.textAnchor === "middle" ? "center" : style.textAnchor === "end" ? "right" : "left"
      const metric = ctx.measureText(text.textContent)
      const { a, d, e, f } = text.getScreenCTM()
      const x = +text.getAttribute("x") * a + e
      const y = +text.getAttribute("y") * d + f
      return { left: x - metric.actualBoundingBoxLeft * a, right: x + metric.actualBoundingBoxRight * a,
        top: y - metric.actualBoundingBoxAscent * d, bottom: y + metric.actualBoundingBoxDescent * d,
        size: parseFloat(style.fontSize) * d, part: text.dataset.optionalPart, text: text.textContent }
    }
    const box = (pieces) => ({ left: Math.min(...pieces.map(({ left }) => left)), right: Math.max(...pieces.map(({ right }) => right)),
      top: Math.min(...pieces.map(({ top }) => top)), bottom: Math.max(...pieces.map(({ bottom }) => bottom)) })
    return Array.from(svg.querySelectorAll(".chart-line")).map((line) => {
      const bars = [...line.querySelectorAll(".bar-group")].map((bar) => {
        const { a, e } = bar.getScreenCTM()
        const end = [...bar.querySelectorAll(":scope > .barline .barline-glyph")].at(-1)
        return { id: bar.dataset.measureId, x: e, right: e + a * Number(end?.getAttribute("x")) }
      })
      const slots = [...line.querySelectorAll(".optional-chord")].map((node) => {
        const pieces = [...node.querySelectorAll("text")].map(ink)
        return {
          id: node.dataset.slotId, group: node.dataset.groupId, name: node.dataset.chord,
          tier: Number(node.dataset.optionalTier ?? 0),
          pieces, ink: box(pieces), body: box(pieces.filter(({ part }) => part === "chord")),
          scale: node.getScreenCTM().a / node.getScreenCTM().d,
        }
      })
      const primary = [...line.querySelectorAll("text.chord-symbol, .chord-symbol-compact text, .nashville-number, .nashville-number-compact text")].map(ink)
      return { bars, slots, primary }
    })
  })
}

const bars = (lines) => lines.filter((line) => line.bars.length).map((line) => line.bars.map(({ id }) => id))
const alternatives = (lines) => lines.flatMap((line) => line.slots)
const parts = (item) => item.pieces.filter(({ part }) => part !== "chord").map(({ text }) => text)
function checkInk(lines) {
  const gaps = { brackets: [], neighbours: [], tiers: [], primary: [] }
  for (const row of lines) {
    const tiers = new Map()
    for (const item of row.slots) {
      assert.ok(item.scale >= 0.75 - 1e-6, `${item.name} too condensed: ${item.scale}`)
      const start = item.pieces.find(({ part }) => part === "open")
      const end = item.pieces.find(({ part }) => part === "close")
      assert.ok(item.body.right > item.body.left, `${item.name} has no chord ink`)
      if (start) gaps.brackets.push(item.body.left - start.right)
      if (end) gaps.brackets.push(end.left - item.body.right)
      const tier = tiers.get(item.tier) ?? []
      if (tier.length) gaps.neighbours.push(item.ink.left - tier.at(-1).right)
      tier.push(item.ink)
      tiers.set(item.tier, tier)
      if (row.primary.length) {
        gaps.primary.push(Math.min(...row.primary.map(({ top }) => top)) - item.ink.bottom)
        assert.ok(item.pieces.find(({ part }) => part === "chord").size < Math.max(...row.primary.map(({ size }) => size)))
      }
    }
    for (let i = 1; i < tiers.size; ++i) {
      gaps.tiers.push(Math.min(...tiers.get(i - 1).map(({ top }) => top))
        - Math.max(...tiers.get(i).map(({ bottom }) => bottom)))
    }
  }
  for (const [kind, values] of Object.entries(gaps)) {
    assert.ok(values.every((value) => value > 0), `${kind} ink collision: ${values}`)
  }
  return gaps
}

async function pdf(page, name, count, raster = false) {
  await menuClick(page, "Export PDF")
  const dialog = page.getByRole("dialog", { name: "Export PDF" })
  await dialog.locator(".preview-page-badge").first().waitFor()
  if (count) {
    await button(dialog, String(count)).click()
    await dialog.locator('button[aria-pressed="true"]').filter({ hasText: new RegExp(`^${count}$`) }).waitFor()
  }
  const preview = dialog.locator(".preview-page svg").first()
  await preview.waitFor()
  const lines = await geometry(preview)
  const bytes = await download(page, "Download PDF", `${name}.pdf`, dialog)
  assert.match(bytes.subarray(0, 8).toString(), /^%PDF-1\./)
  await dialog.waitFor({ state: "hidden" })
  if (raster) execFileSync("pdftoppm", ["-gray", "-png", "-r", "144", join(proof, `${name}.pdf`), join(proof, name)])
  return { hash: hash(bytes), bytes: bytes.length, lines }
}

async function selectOptional(page, bar, beat, mobile = false) {
  const hit = alternate(page, bar, beat).locator(".optional-chord-hit")
  if (mobile) await hit.tap()
  else await hit.click()
  assert.equal(await score(page).locator(".slot-group--selected").getAttribute("data-slot-id"), slotId(bar, beat))
}

async function enter(page, type, value, extend = false) {
  const actions = page.getByRole("group", { name: "Optional chord actions", exact: true }).filter({ visible: true })
  await button(actions, `${type} optional chord…`).click()
  const dialog = page.getByRole("dialog", { name: `${type} optional chord` })
  await dialog.getByRole("textbox", { name: "Optional chord" }).fill(value)
  if (extend) await dialog.getByRole("combobox", { name: "Optional group" }).selectOption("extend")
  await button(dialog, "Save optional chord").click()
  await dialog.waitFor({ state: "hidden" })
}

function primaryOnly(chart) {
  const sections = structuredClone(chart.sections)
  for (const section of sections) for (const bar of section.measures) for (const beat of bar.beats) {
    for (const slot of beat.slots) delete slot.optional
  }
  return sections
}

function placementMetrics(lines) {
  const slots = alternatives(lines)
  const misplaced = lines.flatMap(({ bars, slots }) => slots.filter(({ id, body }) => {
    const bar = bars.find(({ id: barId }) => id.startsWith(`${barId}-beat-`))
    const center = (body.left + body.right) / 2
    return !bar || !(center >= bar.x - 0.01 && center <= bar.right + 0.01)
  }).map(({ id, name }) => `${id} ${name}`))
  return { symbols: slots.length, misplaced, minScale: Math.min(...slots.map(({ scale }) => scale)),
    tiers: 1 + Math.max(...slots.map(({ tier }) => tier)), barCounts: bars(lines).map((row) => row.length) }
}

async function checkPlacement() {
  const cases = evidence.placement = {}
  const layouts = new Map()
  function record(name, lines) {
    layouts.set(name, lines)
    cases[name] = placementMetrics(lines)
  }
  await session(live, 390, async (page) => {
    await page.addScriptTag({ content: fixtureCode })
    for (const kind of ["every-bar", "every-beat"]) {
      const chart = await page.evaluate((name) => window.fixtures.denseOptionalFixture(name), kind)
      await upload(page, chart)
      record(`Full 390/${kind}`, await geometry(score(page)))
      if (kind === "every-beat") await page.screenshot({ path: join(proof, "dense-full-390.png") })
      await button(page, "Compact").click()
      await score(page).locator(".bar-compact").first().waitFor()
      record(`Compact 390/${kind}`, await geometry(score(page)))
      if (kind === "every-beat") await page.screenshot({ path: join(proof, "dense-compact-390.png") })
      await button(page, "Full").click()
    }
  })
  await session(live, 1280, async (page) => {
    await upload(page, await fixture(page, true, true))
    record("PDF four bars", (await pdf(page, "placement-four-bars", 4)).lines)
  })
  assert.deepEqual(cases["PDF four bars"].barCounts, [4, 4])
  const failures = Object.entries(cases).flatMap(([name, result]) => {
    const expected = name === "PDF four bars" ? 8 : name.endsWith("every-bar") ? 16 : 32
    assert.equal(result.symbols, expected, name)
    return [
      ...(result.misplaced.length ? [`${name} has ${result.misplaced.length} off-bar centres`] : []),
      ...(result.minScale < 0.75 - 1e-6 ? [`${name} squeezed to ${result.minScale.toFixed(3)}`] : []),
    ]
  })
  assert.deepEqual(failures, [], failures.join("\n"))
  assert.ok(cases["Full 390/every-beat"].tiers > 1 && cases["Compact 390/every-beat"].tiers > 1)
  for (const [name, lines] of layouts) {
    const gaps = checkInk(lines)
    cases[name].minimumGaps = Object.fromEntries(Object.entries(gaps).filter(([, values]) => values.length)
      .map(([key, values]) => [key, Math.min(...values)]))
  }
}

async function checkJourneys() {
  let saved
  await session(live, 390, async (page) => {
    const base = await fixture(page, false, false)
    await upload(page, base)
    const take = () => page.evaluate(() => window.notes.splice(0))
    const tapGrid = (beat) => slotNode(page, 1, beat).locator(".slot-hit-area").tap()
    const drawer = page.locator(".mobile-chord-keys details").filter({ hasText: "Chord actions" })
    const openActions = async () => {
      if (!await drawer.evaluate((node) => node.open)) await drawer.locator("summary").tap()
    }
    await tapGrid(3)
    await page.waitForFunction(() => window.notes.length >= 2)
    const before = await take()
    await openActions()
    await enter(page, "Add", "F#dim")
    await tapGrid(4)
    await openActions()
    await take()
    await enter(page, "Add", "Bm7b5/F", true)
    const afterSave = await take()
    await tapGrid(1)
    await take()
    await tapGrid(3)
    await page.waitForFunction(() => window.notes.length >= 2)
    const after = await take()
    await tapGrid(4)
    const optionalOnly = await take()
    assert.deepEqual(afterSave, [])
    assert.deepEqual(after, before)
    assert.deepEqual(optionalOnly, [])
    evidence.audition = { before, after, afterSave, optionalOnly }

    await upload(page, await fixture(page, true, false))
    const lines = await geometry(score(page))
    evidence.views.full390 = { bars: bars(lines), gaps: checkInk(lines) }
    assert.equal(await slotNode(page, 1, 3).locator(".chord-symbol").getAttribute("data-chord"), "F7")
    assert.equal(await slotNode(page, 1, 4).locator(".chord-symbol").count(), 0)
    const beatThree = alternatives(lines).find(({ id }) => id === slotId(1, 3)).body
    const beatThreeCenter = (beatThree.left + beatThree.right) / 2
    const { x, width } = await slotNode(page, 1, 3).locator(".slot-hit-area").boundingBox()
    assert.ok(beatThreeCenter >= x && beatThreeCenter <= x + width,
      `F#dim centre ${beatThreeCenter} outside beat 3 [${x}, ${x + width}]`)
    evidence.views.full390.beatThree = { clippedHitArea: [x, x + width], optionalCenter: beatThreeCenter }
    await page.locator(".chart-container").evaluate((node) => { node.scrollTop = 0 })
    await page.screenshot({ path: join(proof, "full-390.png") })
    await upload(page, await fixture(page, true, true))
    evidence.narrowPdf = await pdf(page, "narrow-monochrome", 2, true)
    assert.equal(alternatives(evidence.narrowPdf.lines).length, 8)
    assert.deepEqual(bars(evidence.narrowPdf.lines).map((row) => row.length), [2, 2, 2, 2])
    evidence.narrowPdf.gaps = checkInk(evidence.narrowPdf.lines)
    await menuClick(page, "Bars per line: 6")
    await page.waitForFunction(() => Number(document.querySelector("#chart-area")?.dataset.layoutScale) < 1)
    await selectOptional(page, 1, 4, true)
    evidence.scaledHit = { viewport: 390, scale: Number(await score(page).getAttribute("data-layout-scale")),
      selected: slotId(1, 4) }
  }, { audio: true })

  await session(live, 1280, async (page) => {
    const source = await fixture(page, true, true)
    const plain = structuredClone(source)
    plain.sections = primaryOnly(source)
    await upload(page, plain)
    if (await button(page, "Collapse properties").isVisible()) await button(page, "Collapse properties").click()
    const baseline = bars(await geometry(score(page)))
    await upload(page, source)
    const wide = await geometry(score(page))
    assert.deepEqual(bars(wide), baseline)
    evidence.views.full1280 = { bars: bars(wide), gaps: checkInk(wide) }
    await page.screenshot({ path: join(proof, "full-1280.png") })

    await score(page).locator(".chart-title").click()
    await page.getByRole("tab", { name: "Layout" }).click()
    const count = page.getByRole("combobox", { name: "Bars Per Line" })
    if ((await count.textContent()) === "Auto") {
      await count.click()
      await page.getByRole("option", { name: /^Fixed/ }).click()
    }
    await page.getByRole("spinbutton", { name: "Measures Per Line" }).fill("4")
    await button(page, "Collapse properties").click()
    const fixed = await geometry(score(page))
    const items = alternatives(fixed)
    assert.deepEqual(bars(fixed).map((line) => line.length), [4, 4])
    assert.deepEqual(items.filter(({ group }) => group === "single").map(parts), [["(", ")"]])
    assert.deepEqual(items.filter(({ group }) => group === "adjacent").map(parts), [["(", ")"]])
    assert.deepEqual(items.filter(({ group }) => group === "inside-line").map(parts), [["("], [")"]])
    assert.deepEqual(items.filter(({ group }) => group === "wrap").map(parts), [["(", "…"], ["…", ")"]])
    assert.equal(fixed.filter((line) => line.slots.some(({ group }) => group === "wrap")).length, 2)
    evidence.views.fixed4 = { bars: bars(fixed), items, gaps: checkInk(fixed) }
    await score(page).evaluate((node) => { node.style.filter = "grayscale(1)" })
    await page.screenshot({ path: join(proof, "full-fixed-4-monochrome.png") })
    evidence.fixedPdf = await pdf(page, "fixed-4-monochrome", 4, true)
    assert.deepEqual(bars(evidence.fixedPdf.lines), bars(fixed))
    assert.deepEqual(alternatives(evidence.fixedPdf.lines).map(parts), items.map(parts))
    evidence.fixedPdf.gaps = checkInk(evidence.fixedPdf.lines)

    for (const name of ["Chords", "Chords + Nashville"]) await button(page, `Notation: ${name}`).click()
    assert.equal(await alternate(page, 1, 3).getAttribute("data-chord"), "7°")
    assert.equal(await alternate(page, 1, 4).getAttribute("data-chord"), "3ø7")
    evidence.nashville = ["7°", "3ø7"]
    await button(page, "Notation: Nashville").click()

    await selectOptional(page, 1, 3)
    if (await button(page, "Expand properties").isVisible()) await button(page, "Expand properties").click()
    await page.getByRole("tab", { name: "Tools", exact: true }).click()
    await enter(page, "Edit", "F#dim7")
    assert.equal(await alternate(page, 1, 3).getAttribute("data-chord"), "F#dim7")
    await selectOptional(page, 1, 4)
    await enter(page, "Edit", "/Ab")
    assert.equal(await alternate(page, 1, 4).getAttribute("data-chord"), "Bm7b5/Ab")
    for (const [action, expected] of [["Undo", "Bm7b5/F"], ["Redo", "Bm7b5/Ab"]]) {
      await button(page.getByRole("toolbar", { name: "Chart editor toolbar" }), action).click()
      assert.equal(await alternate(page, 1, 4).getAttribute("data-chord"), expected)
    }
    saved = JSON.parse(await download(page, "Export JSON", "roundtrip.json"))
    assert.deepEqual(primaryOnly(saved), plain.sections)
    const markdown = await download(page, "Export Markdown", "roundtrip.md")
    assert.match(markdown.toString(), /Bar 1, beat 3, 4: \[opt: \(F#dim7 Bm7b5\/Ab\)\]/)
    await upload(page, plain)
    assert.equal(await score(page).locator(".optional-chord").count(), 0)
    await upload(page, saved)
    assert.equal(await alternate(page, 1, 4).getAttribute("data-chord"), "Bm7b5/Ab")
    evidence.roundtrip = { endpoint: "F#dim7", bass: "Bm7b5/Ab", primaryUnchanged: true,
      edits: ["F#dim → F#dim7", "Bm7b5/F → Bm7b5/Ab → Undo /F → Redo /Ab", "Export JSON, import plain fixture, re-import exported JSON"] }
  })

  await session(candidate, 1280, async (page) => {
    assert.equal(await alternate(page, 1, 4).getAttribute("data-chord"), "Bm7b5/Ab")
    assert.equal(await score(page).locator(".optional-chord-hit").count(), 0)
    assert.equal(await page.getByRole("group", { name: "Optional chord actions" }).count(), 0)
    const reopened = JSON.parse(await download(page, "Export JSON", "readonly.json"))
    assert.deepEqual(reopened.sections, saved.sections)
    evidence.roundtrip.readOnly = "GET-only local shortcode fixture, no alternate hit targets or edit controls, exported sections identical"
  }, { share: saved })

  await session(live, 360, async (page) => {
    const chart = await fixture(page, true, false)
    const plain = structuredClone(chart)
    plain.sections = primaryOnly(chart)
    await upload(page, plain)
    await button(page, "Compact").click()
    await score(page).locator(".bar-compact").first().waitFor()
    const before = bars(await geometry(score(page)))
    await button(page, "Full").click()
    await upload(page, chart)
    await button(page, "Compact").click()
    await score(page).locator(".bar-compact").first().waitFor()
    const after = await geometry(score(page))
    assert.deepEqual(bars(after), before)
    assert.equal(alternatives(after).length, 2)
    assert.equal(await score(page).locator(".optional-chord-hit").count(), 0)
    evidence.views.compact360 = { bars: bars(after), gaps: checkInk(after) }
    await page.screenshot({ path: join(proof, "compact-360.png") })
  })

  evidence.parityPdf = {}
  for (const [label, origin] of [["main", main], ["candidate", candidate]]) {
    await session(origin, 1280, async (page) => {
      const first = await pdf(page, `${label}-autumn`)
      await upload(page, await fixture(page, false, false))
      const second = await pdf(page, `${label}-april-primary`, 4)
      evidence.parityPdf[label] = [first.hash, second.hash]
    })
  }
  assert.deepEqual(evidence.parityPdf.main, evidence.parityPdf.candidate)
  console.log("Optional chord browser, SVG ink, audition, read-only, and PDF checks passed.")
}

try {
  await checkPlacement()
  console.log("Dense optional placement passed in Full, Compact and the fixed four-bar PDF.")
  if (!process.argv.includes("--placement-only")) await checkJourneys()
} finally {
  await writeFile(join(proof, "browser-evidence.json"), JSON.stringify(evidence, null, 2))
  await browser.close()
}
