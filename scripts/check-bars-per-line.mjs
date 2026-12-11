// Run with CHORDEE_BROWSER_MODULES against the candidate and a clean main preview.
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserScript, layoutSource, runner } from "./layout-parity/chromium.mjs"

const candidate = process.env.CHORDEE_BROWSER_ORIGIN ?? "http://localhost:5510"
const main = process.env.CHORDEE_MAIN_ORIGIN ?? "http://localhost:5511"
const reviewOnly = process.argv.includes("--review-only")
const out = process.env.CHORDEE_BROWSER_PROOF
assert.ok(out, "Set CHORDEE_BROWSER_PROOF")
await mkdir(out, { recursive: true })

const fixtureCode = await browserScript(layoutSource("barsPerLineFixture.ts").pathname, "barsPerLineFixtures")
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const evidence = { chromium: browser.version(), candidate: {}, main: {} }
const button = (page, name) => page.getByRole("button", { name, exact: true })
const score = (page) => page.locator("#chart-area")

async function ready(page) {
  await score(page).locator(".bar-group").first().waitFor()
  await page.evaluate(() => document.fonts.ready)
}

async function open(origin, width, run) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: mobile ? 844 : 800 }, deviceScaleFactor: 2,
    isMobile: mobile, hasTouch: mobile, serviceWorkers: "block", bypassCSP: true,
  })
  try {
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    await page.goto(origin)
    await ready(page)
    await run(page)
  } finally {
    await context.close()
  }
}

async function importChart(page, name) {
  await page.addScriptTag({ content: fixtureCode })
  const data = await page.evaluate((fixture) => window.barsPerLineFixtures[fixture](), name)
  await page.clock.setFixedTime(new Date("2026-12-11T00:00:00Z"))
  const menu = button(page, "Editor menu")
  if (await menu.isVisible() && !await button(page, "Import").isVisible()) await menu.click()
  const choose = page.waitForEvent("filechooser")
  await button(page, "Import").click()
  await (await choose).setFiles({ name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByRole("img", { name: `Chord chart: ${data.meta.title}`, exact: true }).waitFor()
  if (await menu.isVisible() && await button(page, "Import").isVisible()) await menu.click()
  await ready(page)
}

async function rowsAndInk(page) {
  return score(page).evaluate((svg) => {
    const canvas = document.createElement("canvas").getContext("2d")
    function ink(el) {
      const { fontWeight, fontSize, fontFamily, textAnchor } = getComputedStyle(el)
      canvas.font = `${fontWeight} ${fontSize} ${fontFamily}`
      const m = canvas.measureText(el.textContent)
      const { a, e } = el.getScreenCTM()
      const x = (+el.getAttribute("x") - (textAnchor === "middle" ? m.width / 2 : 0)) * a + e
      return { left: x - m.actualBoundingBoxLeft * a, right: x + m.actualBoundingBoxRight * a }
    }
    const sections = new Map()
    const chordGaps = []
    const barGaps = []
    const rowGaps = []
    const actualScale = svg.getScreenCTM().a
    const chart = svg.closest(".chart-container")
    for (const line of svg.querySelectorAll(".chart-line")) {
      const bars = [...line.querySelectorAll(":scope > .bar-group")]
      if (!bars.length) continue
      const id = bars[0].dataset.sectionId
      if (!sections.has(id)) sections.set(id, [])
      sections.get(id).push(bars.length)
      const all = bars.flatMap((bar) => {
        const symbols = [...bar.querySelectorAll(".chord-symbol")].map((symbol) => {
          if (symbol.tagName === "text") return ink(symbol)
          const parts = [...symbol.querySelectorAll("text")].map(ink)
          return { left: Math.min(...parts.map((p) => p.left)), right: Math.max(...parts.map((p) => p.right)) }
        })
        chordGaps.push(...symbols.slice(1).map((symbol, i) => symbol.left - symbols[i].right))
        const lines = bar.querySelectorAll(":scope > .barline .barline-glyph")
        if (lines.length >= 2 && symbols.length) {
          barGaps.push(symbols[0].left - ink(lines[0]).right, ink(lines[1]).left - symbols.at(-1).right)
        }
        return symbols
      })
      rowGaps.push(...all.slice(1).map((symbol, i) => symbol.left - all[i].right))
    }
    return { rows: [...sections.values()], actualScale, scale: Number(svg.dataset.layoutScale ?? 1),
      viewport: innerWidth, chartWidth: chart.clientWidth, overflow: chart.scrollWidth - chart.clientWidth,
      chordPairs: chordGaps.length, minChordGap: Math.min(...chordGaps),
      minBarGap: Math.min(...barGaps), minRowGap: Math.min(...rowGaps) }
  })
}

async function setCount(page, count) {
  await score(page).locator(".chart-title").click()
  await page.getByRole("tab", { name: "Layout" }).click()
  const bars = page.getByRole("combobox", { name: "Bars Per Line" })
  if ((await bars.textContent()) === "Auto") {
    await bars.click()
    await page.getByRole("option", { name: /^Fixed/ }).click()
  }
  await page.getByRole("spinbutton", { name: "Measures Per Line" }).fill(String(count))
  await button(page, "Collapse properties").click()
}

async function tapChords(page, count) {
  const matches = []
  for (const index of [0, 2, 8]) {
    const chord = score(page).locator(".chord-symbol").nth(index)
    const slot = chord.locator("..")
    const expected = await chord.getAttribute("data-chord")
    const id = await slot.getAttribute("data-slot-id")
    await chord.tap()
    assert.equal(await score(page).locator(".slot-group--selected").getAttribute("data-slot-id"), id)
    const input = page.locator(".chord-input-inline")
    assert.equal(await input.getAttribute("data-slot-id"), id)
    assert.equal(await input.getByRole("textbox").inputValue(), expected)
    const field = input.getByRole("textbox")
    const { fontSize, visualFont } = await field.evaluate((el) => {
      const style = getComputedStyle(el)
      const fontSize = parseFloat(style.fontSize)
      const scale = new DOMMatrixReadOnly(style.transform === "none" ? undefined : style.transform).a
      return { fontSize, visualFont: fontSize * scale }
    })
    const box = await field.boundingBox()
    const anchor = await input.boundingBox()
    const text = await chord.boundingBox()
    const dx = box.x + box.width / 2 - (text.x + text.width / 2)
    const dy = anchor.y - text.y
    const chordFont = await chord.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a)
    assert.ok(Math.abs(dx) < 1 && Math.abs(dy + 2) < 1, `${expected}: input vs chord Δ ${dx}, ${dy}`)
    assert.ok(Math.abs(visualFont - chordFont) < 0.6, `${expected}: input font ${visualFont} vs chord font ${chordFont}`)
    matches.push({ chord: expected, dx, dy, fontSize, visualFont })
  }
  await page.screenshot({ path: join(out, `full-fixed-${count}-tap-390.png`) })
  const slots = await score(page).locator(".slot-group").evaluateAll((nodes) => nodes.map((node) => node.dataset.slotId))
  const selected = await score(page).locator(".slot-group--selected").getAttribute("data-slot-id")
  await score(page).press("ArrowRight")
  assert.equal(await score(page).locator(".slot-group--selected").getAttribute("data-slot-id"), slots[slots.indexOf(selected) + 1])
  return matches
}

async function checkZoom(page) {
  const before = await rowsAndInk(page)
  const menu = button(page, "Editor menu")
  await menu.tap()
  await button(page, "Zoom In").tap()
  await menu.tap()
  const after = await rowsAndInk(page)
  return { before, after }
}

async function overflowGeometry(page) {
  return score(page).evaluate((svg) => {
    const chart = svg.closest(".chart-container")
    const svgRect = svg.getBoundingClientRect()
    const lines = [...svg.querySelectorAll(".chart-line")].flatMap((line) => {
      const bars = [...line.querySelectorAll(":scope > .bar-group")]
      if (!bars.length) return []
      const last = [...bars.at(-1).querySelectorAll(":scope > .barline .barline-glyph")].at(-1)
      const matrix = last.getScreenCTM()
      const right = matrix.e + last.x.baseVal[0].value * matrix.a - svgRect.left
      return [{ section: bars[0].dataset.sectionId, right,
        longLyric: bars.some((bar) => bar.dataset.measureId === "oversized-lyric-bar"),
        bars: bars.map((bar) => bar.getScreenCTM().e - svgRect.left) }]
    })
    const lyric = svg.querySelector(".beat-lyric-text")
    return { width: chart.clientWidth, svgWidth: svgRect.width, chartScrollWidth: chart.scrollWidth,
      pageWidth: document.documentElement.scrollWidth, viewport: innerWidth,
      actualScale: svg.getScreenCTM().a, lyricFont: lyric && getComputedStyle(lyric).fontSize, lines }
  })
}

async function checkOversizedLyric(page) {
  const before = await overflowGeometry(page)
  await importChart(page, "oversizedLyricFixture")
  const after = await overflowGeometry(page)
  return { before, after }
}

async function checkFixedCounts(page) {
  const fixed = {}
  for (const count of [3, 4]) {
    await setCount(page, count)
    const metrics = await rowsAndInk(page)
    await page.screenshot({ path: join(out, `full-fixed-${count}-390.png`) })
    fixed[count] = { ...metrics, taps: await tapChords(page, count) }
  }
  return fixed
}

function reviewFailures({ oversized, zoom, fixed }) {
  const failures = []
  const { before, after } = oversized
  const sectionB = (lines) => lines.filter(({ section }) => section === lines.at(-1).section)
    .map(({ right, bars }) => ({ right, bars }))
  const rowEnd = before.lines.at(-1).right
  if (after.svgWidth > after.width || after.chartScrollWidth > after.width ||
      after.pageWidth > after.viewport || after.actualScale !== 1 || !after.lyricFont ||
      after.lines.filter(({ longLyric, bars }) => longLyric && bars.length === 1).length !== 1 ||
      after.lines.some(({ right }) => Math.abs(right - rowEnd) > 0.05) ||
      JSON.stringify(sectionB(before.lines)) !== JSON.stringify(sectionB(after.lines))) {
    failures.push("Full Auto oversized lyric must stay within the viewport without widening other rows")
  }
  if (Math.abs(zoom.after.actualScale / zoom.before.actualScale - 1.1) > 0.001 ||
      zoom.after.overflow <= 0 || JSON.stringify(zoom.before.rows) !== JSON.stringify(zoom.after.rows)) {
    failures.push("Zoom In must grow a fitted fixed-count chart by 10% without changing rows")
  }
  if (Object.values(fixed).some(({ taps }) => taps.some(({ fontSize }) => fontSize < 16))) {
    failures.push("A scaled chord input must have a computed font-size of at least 16 px")
  }
  return failures
}

async function meterGaps(page) {
  return score(page).evaluate((svg) => {
    const bridge = svg.querySelector('[data-measure-id="key-study-13"]')
    const meterBar = svg.querySelector('[data-measure-id="key-study-2"]')
    const header = svg.querySelector('.section-header[data-section-id="bridge"]')
    const previous = meterBar.previousElementSibling
    const barline = bridge.querySelector(":scope > .barline .barline-glyph")
    const slash = [...previous.querySelectorAll(".slash-notehead")].at(-1)
    const time = meterBar.querySelector(".time-signature-display")
    return { headerDelta: header.getScreenCTM().e - barline.getScreenCTM().e,
      openingKey: bridge.querySelector(".clef-key-signature")?.dataset.key,
      meterToSlash: time.getBoundingClientRect().left - slash.getBoundingClientRect().right }
  })
}

async function exportPDF(page, label) {
  await page.clock.setFixedTime(new Date("2026-12-11T00:00:00Z"))
  await button(page, "Export PDF").click()
  const dialog = page.getByRole("dialog", { name: "Export PDF" })
  await dialog.locator(".preview-page-badge").first().waitFor()
  const pending = page.waitForEvent("download", { timeout: 30000 })
  await button(dialog, "Download PDF").click()
  const path = join(out, `${label}.pdf`)
  await (await pending).saveAs(path)
  return createHash("sha256").update(await readFile(path)).digest("hex")
}

try {
  for (const [label, origin] of reviewOnly ? [["candidate", candidate]] : [["main", main], ["candidate", candidate]]) {
    const data = evidence[label]
    for (const width of reviewOnly ? [390] : [390, 1280]) {
      await open(origin, width, async (page) => {
        if (width === 1280) await button(page, "Collapse properties").click()
        data[`auto${width}`] = await rowsAndInk(page)
        if (width === 390 && label === "candidate") {
          data.fixed = await checkFixedCounts(page)
          data.zoom = await checkZoom(page)
        }
        if (width === 1280) data.autumnPdf = await exportPDF(page, `${label}-autumn`)
      })
    }
    await open(origin, 390, async (page) => { data.oversized = await checkOversizedLyric(page) })
    if (reviewOnly) continue
    data.compact = {}
    await open(origin, 360, async (page) => {
      for (const chart of ["Autumn Leaves", "A Fine Romance"]) {
        if (chart === "A Fine Romance") await importChart(page, "fineRomanceFixture")
        if (label === "candidate") await setCount(page, 1)
        await button(page, "Compact").click()
        await ready(page)
        const styles = data.compact[chart] = {}
        for (const style of ["stock", "compact"]) {
          await page.getByRole("combobox", { name: "Chord symbols" }).selectOption(style)
          styles[style] = await rowsAndInk(page)
          await page.screenshot({ path: join(out, `${label}-${chart === "Autumn Leaves" ? "autumn" : "romance"}-${style}-360.png`) })
        }
        await button(page, "Full").click()
      }
    })
    await open(origin, 1280, async (page) => {
      await importChart(page, "meterSpacingFixture")
      if (await button(page, "Collapse properties").isVisible()) await button(page, "Collapse properties").click()
      const opening = await meterGaps(page)
      await page.setViewportSize({ width: 768, height: 900 })
      await page.waitForFunction(() => {
        const chart = document.querySelector(".chart-container")
        return chart.clientWidth === 728 && document.querySelector("#chart-area").width.baseVal.value === 728
      })
      data.meter = { ...opening, meterToSlash: (await meterGaps(page)).meterToSlash }
      await page.screenshot({ path: join(out, `${label}-meter-768.png`) })
      data.meterPdf = await exportPDF(page, `${label}-meter`)
    })
  }
} finally {
  await writeFile(join(out, "browser-evidence.json"), JSON.stringify(evidence, null, 2))
  await browser.close()
}

const { candidate: c, main: b } = evidence
const failures = reviewFailures(c)
assert.deepEqual(failures, [], failures.join("\n"))
if (reviewOnly) {
  console.log("Review regressions passed.")
} else {
  for (const count of [3, 4]) {
    const fixed = c.fixed[count]
    assert.deepEqual(fixed.rows, Array(2).fill(count === 3 ? [3, 3, 2] : [4, 4]))
    assert.ok(fixed.scale > 0 && fixed.scale < 1 && Math.abs(fixed.scale - fixed.actualScale) < 0.001)
    assert.ok(fixed.minRowGap > 0 && fixed.minBarGap > 0 && fixed.overflow <= 0)
  }
  assert.equal(c.oversized.after.svgWidth, b.oversized.after.svgWidth)
  assert.equal(c.oversized.after.lyricFont, b.oversized.after.lyricFont)
  assert.equal(c.auto390.scale, 1)
  assert.equal(c.auto390.actualScale, 1)
  assert.ok(c.auto390.rows.flat().length < b.auto390.rows.flat().length)
  assert.ok(c.auto390.rows.flat().every((count) => count >= 2))
  assert.deepEqual(c.auto1280.rows, b.auto1280.rows)
  assert.deepEqual(c.auto1280.rows, [[4, 4], [4, 4]])
  for (const chart of Object.values(c.compact)) {
    for (const style of Object.values(chart)) {
      assert.ok(style.rows.every((section) => section.every((count, i) => count >= 2 && (i === 0 || count <= section[i - 1]))))
      assert.ok(style.chordPairs > 0 && style.minChordGap >= 3.99 && style.overflow <= 0)
    }
  }
  assert.notDeepEqual(c.compact["A Fine Romance"].stock.rows[0], [3, 4, 1])
  assert.ok(Math.abs(b.meter.headerDelta) > 1 && Math.abs(c.meter.headerDelta) < 0.01)
  assert.equal(c.meter.openingKey, "Ab")
  assert.ok(b.meter.meterToSlash < 0 && c.meter.meterToSlash > 0)
  assert.equal(c.autumnPdf, b.autumnPdf)
  assert.equal(c.meterPdf, b.meterPdf)
  console.log("Bars per line, scaled touch and keyboard selection, SVG ink, and fixed-clock PDF checks passed.")
}
