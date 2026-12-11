// Run against the local dev server on 5490 with the pinned Playwright runner.
import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserScript, layoutSource, runner } from "./layout-parity/chromium.mjs"

const origin = "http://localhost:5490"
const out = process.env.CHORDEE_BROWSER_PROOF
assert.ok(out, "Set CHORDEE_BROWSER_PROOF")
await mkdir(out, { recursive: true })
const fixtureCode = await browserScript(layoutSource("keyChangeFixture.ts").pathname, "keyStudy")
const romanceCode = await browserScript(layoutSource("compact.ts").pathname, "compactProof")
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const evidence = { chromium: browser.version(), views: {} }
const button = (scope, name) => scope.getByRole("button", { name, exact: true })
const chart = (page, title = "Key signature study") => page.getByRole("img", { name: `Chord chart: ${title}`, exact: true })
const bar = (scope, number) => scope.locator(`.bar-group[data-measure-id="key-study-${number}"]`)
const target = (scope, number) => bar(scope, number).locator(".slot-hit-area").first()
const flats = (count) => Array(count).fill("e260")
const naturals = (count) => Array(count).fill("e261")

async function open(width, share, audio = false) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 900 }, deviceScaleFactor: 2,
    hasTouch: mobile, isMobile: mobile, serviceWorkers: "block", bypassCSP: true,
  })
  context.setDefaultTimeout(12000)
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (share && url.origin === origin && url.pathname === "/c/readonly") {
      return route.fetch({ url: origin + "/" }).then((response) => route.fulfill({ response }))
    }
    if (share && url.origin === "https://apps.pepperhorn.com" && url.pathname === "/items/shortcoder") {
      const headers = { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, OPTIONS" }
      if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers })
      if (route.request().method() === "GET") return route.fulfill({
        headers, json: { data: [{ id: "fixture", code: "readonly", visibility_at_create: "public", anonymous_payload: share }] },
      })
    }
    if (url.origin !== origin) return route.abort()
    if (!audio || !url.pathname.endsWith("/smplr.js")) return route.continue()
    return route.fulfill({ contentType: "application/javascript", body: `
      export class Soundfont {
        constructor(context, { instrument }) { this.instrument = instrument; this.load = Promise.resolve(this) }
        start({ note }) { window.notes.push([this.instrument, note]) }
        stop() {}
      }
    ` })
  })
  await context.addInitScript((audio) => {
    window["exportSvgs"] = []
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type.startsWith("image/svg+xml")) window["exportSvgs"].push(blob.text())
      return create(blob)
    }
    if (audio) {
      window.notes = []
      window.AudioContext = class {
        state = "running"
        currentTime = 0
        async resume() {}
      }
    }
  }, audio)
  const page = await context.newPage()
  page.on("pageerror", (error) => console.error(error.message))
  await page.goto(origin + (share ? "/c/readonly" : ""))
  await chart(page, share ? share.meta.title : "Autumn Leaves").waitFor()
  await page.evaluate(() => document.fonts.ready)
  return page
}

async function importChart(page, data) {
  const menu = button(page, "Editor menu")
  const mobile = await menu.isVisible()
  if (mobile) await menu.click()
  const choose = page.waitForEvent("filechooser")
  await button(page, "Import").click()
  await (await choose).setFiles({
    name: "key-signatures.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)),
  })
  await chart(page, data.meta.title).waitFor()
  await page.evaluate(() => document.fonts.ready)
  if (mobile) await menu.click()
}

async function signatures(scope) {
  return scope.locator(".chart-line").evaluateAll((lines) => {
    const glyphs = (stub) => [...stub.querySelectorAll(".key-sig-accidental")].map((el) => el.textContent.codePointAt(0).toString(16))
    return lines.flatMap((line) => {
      const bars = [...line.querySelectorAll(".bar-group")]
      if (!bars.length) return []
      const stubs = (bar) => [...bar.querySelectorAll(".clef-key-signature")]
      const opening = stubs(bars[0])[0]
      const changes = bars.flatMap((bar) => stubs(bar).filter((stub) => stub.hasAttribute("data-previous-key")).map((stub) => ({
        bar: Number(bar.dataset.measureId.split("-").at(-1)),
        key: stub.dataset.key, from: stub.dataset.previousKey, glyphs: glyphs(stub),
        clefs: stub.querySelectorAll(".clef-glyph").length,
      })))
      return [{
        first: Number(bars[0].dataset.measureId.split("-").at(-1)),
        opening: opening ? { key: opening.dataset.key, glyphs: glyphs(opening) } : null,
        changes,
      }]
    })
  })
}

function checkSignatures(rows, opens) {
  assert.ok(rows.length)
  const changes = rows.flatMap((row) => row.changes)
  assert.deepEqual(changes.map(({ bar, key, from, glyphs }) => ({ bar, key, from, glyphs })), [
    { bar: 9, key: "Ab", from: "Eb", glyphs: flats(4) },
    { bar: 17, key: "C", from: "Ab", glyphs: naturals(4) },
  ])
  for (const row of rows) {
    const { first, opening } = row
    const expected = first < 9 ? { key: "Eb", glyphs: flats(3) }
      : first === 17 ? { key: "C", glyphs: naturals(4) }
      : first < 17 ? { key: "Ab", glyphs: flats(4) } : { key: "C", glyphs: [] }
    if (opens(first) || first === 9 || first === 17) assert.deepEqual(opening, expected, `Opening at bar ${first}`)
    else assert.equal(opening, null, `Unexpected opening at bar ${first}`)
    for (const change of row.changes) assert.equal(change.clefs, Number(change.bar === first && opens(first)))
  }
}

async function checkOrder(scope, number = 9) {
  const order = await bar(scope, number).evaluate((group) => {
    const text = (selector) => [...group.querySelectorAll(selector)].map((el) => {
      const box = el.getBoundingClientRect()
      return [box.left, box.right]
    })
    const right = (boxes) => Math.max(...boxes.map((box) => box[1]))
    const left = (boxes) => Math.min(...boxes.map((box) => box[0]))
    const barline = text(":scope > .barline .barline-glyph").slice(0, 1)
    const key = text(".clef-key-signature .key-sig-accidental")
    const time = text(".time-signature-display text")
    if (![barline, key, time].every((boxes) => boxes.length)) throw new Error("Barline, flats or time signature missing")
    const first = group.closest(".chart-line").querySelector(".bar-group") === group
    const gaps = first ? [left(time) - right(key), left(barline) - right(time)]
      : [left(key) - right(barline), left(time) - right(key)]
    return { first, gaps, stubs: group.querySelectorAll(".clef-key-signature").length }
  })
  assert.equal(order.stubs, 1)
  assert.ok(order.gaps.every((gap) => gap > 0), `Bar ${number} ${order.first ? "key → time → barline" : "barline → key → time"} SVG gaps: ${order.gaps}`)
  return order
}

async function saveChanges(page, scope, label) {
  for (const number of [9, 17]) {
    await bar(scope, number).scrollIntoViewIfNeeded()
    await page.screenshot({ path: join(out, `${label}-bar-${number}.png`) })
  }
}

async function download(page, scope, label, fileOps) {
  const pending = page.waitForEvent("download")
  await button(scope, label).click()
  const item = await pending
  assert.equal(await item.failure(), null)
  return fileOps(item)
}

async function pdf(page, name, verify) {
  await page.clock.setFixedTime(new Date("2026-12-11T00:00:00Z"))
  if (await button(page, "Editor menu").isVisible()) await button(page, "Editor menu").click()
  await button(page, "Export PDF").click()
  const dialog = page.getByRole("dialog", { name: "Export PDF" })
  await dialog.locator(".preview-page-badge").first().waitFor()
  if (verify) {
    const pages = dialog.locator(".preview-pages-stack")
    const preview = await signatures(pages)
    checkSignatures(preview, () => true)
    evidence.pdfPreview = { rows: preview, order: await checkOrder(pages) }
  }
  const path = join(out, `${name}.pdf`)
  await download(page, dialog, "Download PDF", (file) => file.saveAs(path))
  const bytes = await readFile(path)
  if (verify) {
    const exported = await page.evaluate(async () => {
      const documents = (await Promise.all(window["exportSvgs"])).map((svg) => new DOMParser().parseFromString(svg, "image/svg+xml"))
      return documents.flatMap((doc) => [...doc.querySelectorAll("[data-previous-key]")].map((stub) => ({
        bar: stub.closest(".bar-group").getAttribute("data-measure-id"),
        glyphs: [...stub.querySelectorAll(".key-sig-accidental")].map((node) => node.textContent.codePointAt(0).toString(16)),
      })))
    })
    assert.deepEqual(exported, [{ bar: "key-study-9", glyphs: flats(4) }, { bar: "key-study-17", glyphs: naturals(4) }])
    execFileSync("pdftoppm", ["-png", "-r", "100", path, join(out, name)])
    evidence.pdfExport = { exported, path, info: execFileSync("pdfinfo", [path], { encoding: "utf8" }) }
  }
  return { sha256: createHash("sha256").update(bytes).digest("hex"), bytes: bytes.length }
}

async function harmonicOutput(page, scope) {
  const output = []
  for (let number = 9; number <= 24; number++) {
    const symbols = await bar(scope, number).locator(".chord-symbol, .nashville-number").allTextContents()
    assert.equal(symbols.length, 2)
    await page.evaluate(() => { window.notes.length = 0 })
    await target(scope, number).click()
    await page.waitForFunction(() => window.notes.length >= 4)
    output.push({ number, symbols, midi: await page.evaluate(() => window.notes.splice(0)) })
  }
  return output
}

const changes = (scope) => scope.locator(".clef-key-signature[data-previous-key]")
async function checkKeyAt(scope, number, expected) {
  const stub = changes(bar(scope, number))
  if (expected === null) await stub.waitFor({ state: "detached" })
  else {
    await stub.and(scope.locator(`[data-key="${expected}"]`)).waitFor({ state: "attached" })
    assert.equal(await stub.getAttribute("data-key"), expected)
  }
}

try {
  const page = await open(1280, undefined, true)
  await page.addScriptTag({ content: fixtureCode })
  const fixture = await page.evaluate(() => window.keyStudy.keyChangeFixture())
  for (const width of [1280, 390]) {
    const view = await open(width)
    for (const clefDisplay of ["start", "section", "eachLine"]) {
      const title = `Key study ${clefDisplay}`
      await importChart(view, { ...fixture, meta: { ...fixture.meta, clefDisplay, title } })
      const scope = chart(view, title)
      const rows = await signatures(scope)
      checkSignatures(rows, (first) => first === 1 || clefDisplay === "eachLine" ||
        (clefDisplay === "section" && [13, 21].includes(first)))
      const label = `full-${width}-${clefDisplay}`
      evidence.views[label] = { rows, order: await checkOrder(scope) }
      if (clefDisplay === "eachLine" || clefDisplay === "section") {
        const regionalOpening = await checkOrder(scope, 13)
        assert.equal(regionalOpening.first, true)
        evidence.views[label].regionalOpening = regionalOpening
      }
      await saveChanges(view, scope, label)
    }
    await view.context().close()
  }

  const compact = await open(360)
  await importChart(compact, fixture)
  await button(compact, "Compact").click()
  const compactScope = compact.locator(".chart--compact")
  await compactScope.waitFor()
  const rows = await signatures(compactScope)
  checkSignatures(rows, (first) => first === 1)
  evidence.views["compact-360"] = { rows, order: await checkOrder(compactScope) }
  await saveChanges(compact, compactScope, "compact-360")
  await compact.emulateMedia({ media: "print" })
  await compactScope.waitFor({ state: "hidden" })
  const printScope = compact.locator(".chart-zoom-wrapper .chart-svg")
  await printScope.waitFor()
  assert.equal(await changes(printScope).count(), 2)
  await compact.context().close()

  const unchanged = structuredClone(fixture)
  unchanged.meta.title = "Key study before edits"
  for (const measure of unchanged.sections.flatMap(({ measures }) => measures)) delete measure.keySignature
  await importChart(page, unchanged)
  const before = await harmonicOutput(page, chart(page, unchanged.meta.title))
  const panel = page.locator(".properties-panel")
  await panel.getByRole("tab", { name: "Tools" }).click()
  const scope = chart(page, unchanged.meta.title)
  await target(scope, 9).click()
  const pick = async (name) => {
    await button(panel, "Key change…").click()
    await button(panel.getByRole("group", { name: "Key signature from this bar" }), name).click()
  }
  await pick("Ab / Fm")
  await checkKeyAt(scope, 9, "Ab")
  await pick("Db / Bbm")
  await checkKeyAt(scope, 9, "Db")
  await button(panel, "Remove key change").click()
  await checkKeyAt(scope, 9, null)
  const history = []
  const toolbar = page.getByRole("toolbar", { name: "Chart editor toolbar" })
  for (const [action, expected] of [["Undo", "Db"], ["Undo", "Ab"], ["Undo", null],
    ["Redo", "Ab"], ["Redo", "Db"], ["Redo", null]]) {
    await button(toolbar, action).click()
    await checkKeyAt(scope, 9, expected)
    history.push([action, expected])
  }
  await pick("Ab / Fm")
  await target(scope, 17).click()
  await pick("C / Am")
  const after = await harmonicOutput(page, scope)
  assert.deepEqual(after, before)
  evidence.harmonicOutput = { before, after }
  const saved = await download(page, page, "Export JSON", async (file) => JSON.parse(await readFile(await file.path(), "utf8")))
  const storedKeys = (data) => data.sections.flatMap(({ measures }) => measures).filter((bar) => bar.keySignature).map((bar) => [bar.id, bar.keySignature])
  assert.deepEqual(storedKeys(saved), [["key-study-9", "Ab"], ["key-study-17", "C"]])
  await importChart(page, { ...unchanged, meta: { ...unchanged.meta, title: "Key study reload separator" } })
  await importChart(page, saved)
  checkSignatures(await signatures(scope), (first) => first === 1)
  const shared = await open(1280, saved)
  const sharedScope = chart(shared, saved.meta.title)
  checkSignatures(await signatures(sharedScope), (first) => first === 1)
  await shared.locator(".properties-panel").getByRole("tab", { name: "Tools" }).click()
  await target(sharedScope, 9).click()
  assert.equal(await button(shared, "Key change…").count(), 0)
  await shared.context().close()
  evidence.edit = { history, storedKeys: storedKeys(saved), reimport: true, readOnlyShare: true }

  await importChart(page, { ...fixture, meta: { ...fixture.meta, clefDisplay: "eachLine" } })
  evidence.pdf = await pdf(page, "key-signature-study", true)
  await page.context().close()

  const edge = await open(1280)
  const same = structuredClone(fixture)
  same.meta.title = "Same key study"
  same.sections[0].measures[9].keySignature = "Ab"
  await importChart(edge, same)
  const sameScope = chart(edge, same.meta.title)
  assert.equal(await changes(sameScope).count(), 2)
  assert.equal(await changes(bar(sameScope, 10)).count(), 0)
  await edge.locator(".properties-panel").getByRole("tab", { name: "Tools" }).click()
  await target(sameScope, 10).click()
  await edge.locator(".delete-measure-btn").click()
  assert.equal(await bar(sameScope, 10).count(), 0)
  await target(sameScope, 9).click()
  await edge.locator(".delete-measure-btn").click()
  assert.equal(await bar(sameScope, 9).count(), 0)
  const remaining = (await signatures(sameScope)).flatMap((row) => row.changes)
  assert.deepEqual(remaining.map(({ bar, from, glyphs }) => ({ bar, from, glyphs })), [{ bar: 17, from: "Eb", glyphs: naturals(3) }])
  const hidden = { ...fixture, meta: { ...fixture.meta, title: "Hidden key study", showKeySignature: false } }
  await importChart(edge, hidden)
  assert.equal(await chart(edge, hidden.meta.title).locator(".key-sig-accidental").count(), 0)
  await edge.context().close()
  evidence.edges = { sameKeyBar: 10, deletedBars: [10, 9], remaining, hiddenGlyphs: 0 }

  const base = process.env.CHORDEE_BASE_PDFS
  if (base) {
    evidence.samplePdfs = {}
    for (const name of ["autumn-leaves", "a-fine-romance"]) {
      const sample = await open(1280)
      if (name === "a-fine-romance") {
        await sample.addScriptTag({ content: romanceCode })
        await importChart(sample, await sample.evaluate(() => window.compactProof.fineRomanceFixture()))
      }
      evidence.samplePdfs[name] = await pdf(sample, name)
      assert.ok((await readFile(join(out, `${name}.pdf`))).equals(await readFile(join(base, `${name}.pdf`))), `${name} PDF differs from main`)
      await sample.context().close()
    }
  }
  await writeFile(join(out, "results.json"), JSON.stringify(evidence, null, 2) + "\n")
  console.log(`Chromium ${evidence.chromium}: ${Object.keys(evidence.views).length} view checks, PDF, 16 matching MIDI auditions, edit/persistence and edge cases; evidence in ${out}`)
} finally {
  await browser.close()
}
