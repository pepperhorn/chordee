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
    const { left, right } = svg.getBoundingClientRect()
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
      const guides = [...line.querySelectorAll(".optional-onset-guide")].map((line) => line.dataset.slotId)
      const rehearsalBottom = line.querySelector(".section-rehearsal-mark")?.getBoundingClientRect().bottom ?? null
      return { bars, slots, primary, svgBounds: { left, right }, guides, rehearsalBottom }
    })
  })
}

const bars = (lines) => lines.filter((line) => line.bars.length).map((line) => line.bars.map(({ id }) => id))
const alternatives = (lines) => lines.flatMap((line) => line.slots)
const parts = (item) => item.pieces.filter(({ part }) => part !== "chord").map(({ text }) => text)
const edgeOverflow = (row, item) => Math.max(row.svgBounds.left - item.ink.left, item.ink.right - row.svgBounds.right)
function checkInk(lines) {
  const gaps = { brackets: [], neighbours: [], tiers: [], primary: [], rehearsal: [] }
  let rehearsalBottom = null
  for (const row of lines) {
    if (row.rehearsalBottom !== null) rehearsalBottom = row.rehearsalBottom
    const tiers = new Map()
    for (const item of row.slots) {
      assert.ok(item.scale >= 0.75 - 1e-6, `${item.name} too condensed: ${item.scale}`)
      assert.ok(edgeOverflow(row, item) <= 0.01, `${item.id} clipped outside SVG by ${edgeOverflow(row, item)} px`)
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
      if (rehearsalBottom !== null) gaps.rehearsal.push(item.ink.top - rehearsalBottom)
    }
    for (let i = 1; i < tiers.size; ++i) {
      gaps.tiers.push(Math.min(...tiers.get(i).map(({ top }) => top))
        - Math.max(...tiers.get(i - 1).map(({ bottom }) => bottom)))
    }
    if (row.bars.length) rehearsalBottom = null
  }
  for (const [kind, values] of Object.entries(gaps)) {
    assert.ok(values.every((value) => value > 0), `${kind} ink collision: ${values}`)
  }
  return gaps
}

async function pdf(page, name, count, raster = false) {
  await menuClick(page, "Export PDF")
  const dialog = page.getByRole("dialog", { name: "Export PDF" })
  if (count) {
    await button(dialog, String(count)).click()
    await dialog.locator('button[aria-pressed="true"]').filter({ hasText: new RegExp(`^${count}$`) }).waitFor()
  }
  const preview = dialog.locator(".preview-page svg").first()
  const alert = dialog.getByRole("alert").first()
  await preview.or(alert).first().waitFor()
  if (await alert.isVisible()) throw new Error(await alert.innerText())
  const pages = await dialog.locator(".preview-page svg").all()
  const lines = (await Promise.all(pages.map(geometry))).flat()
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

async function checkEdges() {
  const cases = evidence.edges = {}
  const failures = []
  function record(name, lines, together = false) {
    const clipped = lines.flatMap((row) => row.slots.map((item) => ({ id: item.id, overflow: edgeOverflow(row, item) })))
      .filter(({ overflow }) => overflow > 0.01)
    const split = lines.flatMap((row) => {
      const groups = new Map()
      for (const { group, tier } of row.slots) {
        const tiers = groups.get(group) ?? new Set()
        tiers.add(tier)
        groups.set(group, tiers)
      }
      return [...groups].filter(([, tiers]) => tiers.size > 1).map(([group]) => group)
    })
    const guides = lines.flatMap((line) => line.guides)
    cases[name] = { ...placementMetrics(lines), clipped, split, guides }
    if (cases[name].misplaced.length) failures.push(`${name}: ${cases[name].misplaced.length} off-bar centres`)
    if (clipped.length) failures.push(`${name}: ${clipped.length} clipped, max ${Math.max(...clipped.map(({ overflow }) => overflow)).toFixed(2)} px`)
    if (together && split.length) failures.push(`${name}: split ${split.join(", ")}`)
    if (!clipped.length) {
      try { checkInk(lines) } catch (error) { failures.push(`${name}: ${error.message}`) }
    }
  }
  for (const width of [360, 390]) {
    await session(live, width, async (page) => {
      await upload(page, await fixture(page, true, true))
      await button(page, "Compact").click()
      await score(page).locator(".bar-compact").first().waitFor()
      const name = `AC2 Compact ${width}`
      record(name, await geometry(score(page)), true)
      await page.screenshot({ path: join(proof, `ac2-compact-${width}.png`) })
      await button(page, "Full").click()
      const wide = await page.evaluate(() => window.fixtures.wideOptionalFixture(true))
      await upload(page, wide)
      await button(page, "Compact").click()
      await score(page).locator(".bar-compact").first().waitFor()
      record(`Wide Compact ${width}`, await geometry(score(page)))
    })
  }
  await session(live, 320, async (page) => {
    await page.addScriptTag({ content: fixtureCode })
    await upload(page, await page.evaluate(() => window.fixtures.wideOptionalFixture(true)))
    record("Wide Full 320", await geometry(score(page)))
  })
  for (const count of ["Auto", 4, 5, 6]) {
    await session(live, 1280, async (page) => {
      await page.addScriptTag({ content: fixtureCode })
      await upload(page, await page.evaluate(() => window.fixtures.wideOptionalFixture()))
      const name = `Wide PDF ${count}`
      try {
        const result = await pdf(page, `wide-pdf-${count}`, count)
        assert.equal(alternatives(result.lines)[0]?.id, slotId(4, 4))
        assert.equal(alternatives(result.lines)[0]?.name, "Db7#9#11b13/Ab")
        record(name, result.lines)
        cases[name].bytes = result.bytes
      } catch (error) {
        cases[name] = { error: error.message }
        failures.push(`${name}: ${error.message}`)
      }
    })
  }
  assert.deepEqual(failures, [], failures.join("\n"))
  assert.ok([4, 5, 6, "Auto"].some((count) => cases[`Wide PDF ${count}`].guides.includes(slotId(4, 4))),
    "A shifted edge chord must retain its onset guide")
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
  if (!process.argv.includes("--placement-only")) {
    await checkEdges()
    console.log("System edge and bracket grouping checks passed, including Auto/4/5/6 PDF downloads.")
  }
  if (!process.argv.includes("--edge-only")) {
    await checkPlacement()
    console.log("Dense optional placement passed in Full, Compact and the fixed four-bar PDF.")
    if (!process.argv.includes("--placement-only")) await checkJourneys()
  }
} finally {
  await writeFile(join(proof, "browser-evidence.json"), JSON.stringify(evidence, null, 2))
  await browser.close()
}
