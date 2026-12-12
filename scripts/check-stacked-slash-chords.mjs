// Start the candidate and dispatch-base previews on ports 5550 and 5551.
// Set CHORDEE_BROWSER_MODULES as in check-editor-browser.md.
import assert from "node:assert/strict"
import { mkdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { runner } from "./layout-parity/chromium.mjs"

const candidate = process.env.CHORDEE_BROWSER_ORIGIN ?? "http://localhost:5550"
const base = process.env.CHORDEE_MAIN_ORIGIN ?? "http://localhost:5551"
const april = JSON.parse(await readFile(process.env.CHORDEE_APRIL ?? "/home/shaun/chordee/downloads/April-Showers.chordee.json", "utf8"))
const aprilOptional = JSON.parse(await readFile(process.env.CHORDEE_APRIL_OPTIONAL ?? "/home/shaun/april-showers-optional.json", "utf8"))
const misbehavin = JSON.parse(await readFile(process.env.CHORDEE_MISBEHAVIN ?? "/home/shaun/aint-misbehavin.json", "utf8"))
const proof = process.env.CHORDEE_BROWSER_PROOF
if (proof) await mkdir(proof, { recursive: true })
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const score = (page) => page.locator("#chart-area")
const button = (scope, name) => scope.getByRole("button", { name, exact: true })
const eps = 0.05

async function session(origin, width, run) {
  const mobile = width < 768
  const context = await browser.newContext({
    viewport: { width, height: 844 }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile, serviceWorkers: "block",
  })
  try {
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
    const page = await context.newPage()
    await page.goto(origin)
    await score(page).locator(".bar-group").first().waitFor()
    return await run(page)
  } finally {
    await context.close()
  }
}

async function upload(page, chart) {
  const menu = button(page, "Editor menu")
  const mobile = await menu.isVisible()
  if (mobile) await menu.click()
  const file = page.waitForEvent("filechooser")
  await button(page, "Import").click()
  await (await file).setFiles({ name: "fixture.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(chart)) })
  await page.getByRole("img", { name: `Chord chart: ${chart.meta.title}`, exact: true }).waitFor()
  if (mobile && await button(page, "Import").isVisible()) await menu.click()
  await page.evaluate(() => document.fonts.ready)
}

async function showcase(page) {
  return page.evaluate(async () => {
    const { createEmptyChart } = await import("/src/lib/utils.ts")
    const chart = createEmptyChart()
    Object.assign(chart.meta, { title: "Stacked slash chords", notationDisplay: "both", measuresPerLine: 4 })
    const chords = [
      { root: "C#", quality: "dom7", bass: "D" },
      { root: "C", quality: "6", bass: "E" },
      { root: "B", quality: "hdim7", bass: "F" },
      { root: "G", quality: "dom7", extensions: ["b9"], bass: "B" },
      { root: "Ab", quality: "maj", bass: "Eb" },
      { root: "F", quality: "min7", bass: "Bb", bassOnly: true },
      { root: "D", quality: "maj", extensions: ["6/9"] },
      { root: "E", quality: "min7" },
    ]
    for (const [i, chord] of chords.entries()) {
      const bar = chart.sections[0].measures[Math.floor(i / 2)]
      const slot = bar.beats[(i % 2) * 2].slots[0]
      slot.id = `stacked-fixture-${i}`
      slot.chord = chord
      if (i < 5) slot.optional = { chord, groupId: `slash-option-${i}` }
    }
    return chart
  })
}

async function geometry(root) {
  return root.evaluate((svg) => {
    const ctx = document.createElement("canvas").getContext("2d")
    const runs = (el) => el.matches("text") && !el.querySelector("tspan")
      ? [el] : [...el.querySelectorAll("text, tspan")].filter((part) => !part.querySelector("tspan"))
    const read = (el) => {
      const parts = runs(el).map((text) => {
        const style = getComputedStyle(text)
        ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        ctx.textAlign = style.textAnchor === "middle" ? "center" : "left"
        const m = ctx.measureText(text.textContent)
        const { a, d, e, f } = text.getScreenCTM()
        const x = +text.getAttribute("x") * a + e
        const baseline = +text.getAttribute("y") * d + f
        return { text: text.textContent, baseline, left: x - m.actualBoundingBoxLeft * a,
          right: x + m.actualBoundingBoxRight * a, top: baseline - m.actualBoundingBoxAscent * d,
          bottom: baseline + m.actualBoundingBoxDescent * d, font: ctx.font, optionalPart: text.dataset.optionalPart }
      })
      return {
        id: el.closest("[data-slot-id]")?.dataset.slotId,
        name: el.dataset.chord ?? el.textContent, paths: el.querySelectorAll("path").length,
        left: Math.min(...parts.map(({ left }) => left)), right: Math.max(...parts.map(({ right }) => right)),
        top: Math.min(...parts.map(({ top }) => top)), bottom: Math.max(...parts.map(({ bottom }) => bottom)), parts,
        scale: el.getScreenCTM().a,
      }
    }
    const { left, right, top, bottom } = svg.getBoundingClientRect()
    return {
      bounds: { left, right, top, bottom },
      overflow: svg.closest(".chart-container")?.scrollWidth - svg.closest(".chart-container")?.clientWidth,
      lines: [...svg.querySelectorAll(".chart-line")].map((line) => ({
        chords: [...line.querySelectorAll(".chord-symbol")].map(read),
        numbers: [...line.querySelectorAll(".nashville-number--secondary, .nashville-number-compact")].map(read),
        optional: [...line.querySelectorAll(".optional-chord")].map(read),
      })),
    }
  })
}

function collisions({ bounds, overflow, lines }) {
  const failures = []
  const gaps = []
  let nashvilleGap = Infinity
  let optionalGap = Infinity
  if (overflow > 0) failures.push(`horizontal overflow ${overflow}px`)
  for (const { chords, numbers, optional } of lines) {
    for (const item of [...chords, ...numbers, ...optional]) {
      if (item.left < bounds.left - eps || item.right > bounds.right + eps ||
          item.top < bounds.top - eps || item.bottom > bounds.bottom + eps) failures.push(`${item.name} outside SVG`)
    }
    const ordered = chords.slice().sort((a, b) => a.left - b.left)
    for (let i = 1; i < ordered.length; i++) {
      const a = ordered[i - 1]
      const b = ordered[i]
      const gap = b.left - a.right
      gaps.push(gap)
      if (gap < -eps) failures.push(`${a.name} / ${b.name}: ${gap.toFixed(2)}px`)
    }
    if (numbers.length && chords.length) {
      nashvilleGap = Math.min(nashvilleGap, Math.min(...chords.map(({ top }) => top)) - Math.max(...numbers.map(({ bottom }) => bottom)))
    }
    if (optional.length && chords.length) {
      optionalGap = Math.min(optionalGap, Math.min(...[...chords, ...numbers].map(({ top }) => top)) - Math.max(...optional.map(({ bottom }) => bottom)))
    }
  }
  if (nashvilleGap < -eps) failures.push(`Nashville gap ${nashvilleGap.toFixed(2)}px`)
  if (optionalGap < -eps) failures.push(`optional gap ${optionalGap.toFixed(2)}px`)
  return { failures, chordGap: Math.min(...gaps), nashvilleGap, optionalGap }
}

function checkStack(item) {
  assert.equal(item.paths, 0, item.name)
  const parts = item.parts.filter(({ optionalPart }) => !optionalPart || optionalPart === "chord")
  const slash = parts.findIndex(({ text }) => text === "/")
  assert.ok(slash > 0 && slash < parts.length - 1, `${item.name}: expected a separately positioned slash glyph`)
  assert.ok(parts[0].baseline < parts[slash].baseline && parts.at(-1).baseline > parts[slash].baseline, item.name)
  for (const upper of parts.slice(0, slash)) for (const bass of parts.slice(slash + 1)) {
    assert.ok(upper.bottom <= bass.top + eps || upper.right <= bass.left + eps, `${item.name}: upper and bass ink collide`)
  }
}

function checkShowcase({ lines }) {
  for (const lane of ["chords", "optional"]) {
    const items = lines.flatMap((line) => line[lane])
    const stack = items.filter(({ name }) => !name.startsWith("/") && /\/[A-G]/.test(name))
    assert.equal(stack.length, 5, lane)
    stack.forEach(checkStack)
  }
}

async function checkEditing(page) {
  await button(page, "Editor menu").click()
  await button(page, "Bars per line: 4").click()
  if (await button(page, "Import").isVisible()) await button(page, "Editor menu").click()
  const slot = score(page).locator('.slot-group[data-slot-id="stacked-fixture-0"]')
  const chord = slot.locator(".chord-symbol")
  await chord.tap()
  const field = page.getByRole("textbox", { name: "Chord input", exact: true })
  await field.waitFor()
  assert.equal(await field.inputValue(), "C#7/D")
  assert.equal(await field.locator("..").getAttribute("data-slot-id"), "stacked-fixture-0")
  const highlight = slot.locator(".slot-selection-highlight")
  const [input, glyph, selection] = await Promise.all([field.boundingBox(), chord.boundingBox(), highlight.boundingBox()])
  const center = (rect) => rect.x + rect.width / 2
  const dx = center(input) - center(glyph)
  const dy = input.y - glyph.y
  const highlightDx = center(selection) - center(glyph)
  assert.ok(Math.abs(dx) <= 2 && Math.abs(dy) <= 2 + eps, `input offset ${dx}, ${dy}`)
  assert.ok(Math.abs(highlightDx) <= 2, `highlight offset ${highlightDx}`)
  const next = await slot.locator("xpath=../following-sibling::*[contains(@class,'beat-group')][1]").locator(".slot-group").first().getAttribute("data-slot-id")
  await field.press("Enter")
  assert.equal(await score(page).locator(".slot-group--selected").getAttribute("data-slot-id"), next)
  await field.press("Escape")
  return { dx, dy, highlightDx, next }
}

try {
  const evidence = {}
  const imports = [["April Showers", april], ["April Showers with optional chords", aprilOptional], ["Ain't Misbehavin'", misbehavin]]
  for (const [label, chart] of imports) {
    evidence[label] = {}
    for (const [version, origin] of [["base", base], ["candidate", candidate]]) {
      evidence[label][version] = await session(origin, 390, async (page) => {
        await upload(page, chart)
        return collisions(await geometry(score(page)))
      })
    }
  }
  const stock = async (origin) => session(origin, 1280, async (page) => {
    await upload(page, await showcase(page))
    const result = await geometry(score(page))
    return result.lines.flatMap(({ chords }) => chords).map(({ name, parts, left, right, scale }) => ({
      name, parts, width: (right - left) / scale,
    }))
  })
  const before = await stock(base)
  const after = await stock(candidate)
  evidence.widths = ["C#7/D", "C6/E", "Bm7b5/F"].map((name) => {
    const a = before.find((item) => item.name === name).width
    const b = after.find((item) => item.name === name).width
    return { name, before: a, after: b, saving: 1 - b / a }
  })
  for (const [label] of imports) assert.deepEqual(evidence[label].candidate.failures, [], label)
  for (const { name, saving } of evidence.widths) assert.ok(saving >= 0.2, `${name}: ${saving * 100}% saving`)
  for (const name of ["/Bb", "D6/9", "Em7"]) {
    const baseline = before.find((item) => item.name === name)
    const current = after.find((item) => item.name === name)
    assert.equal(current.parts.length, 1)
    assert.equal(current.width, baseline.width)
    assert.equal(current.parts[0].font, baseline.parts[0].font)
  }

  evidence.showcaseBase = await session(base, 390, async (page) => {
    await upload(page, await showcase(page))
    return collisions(await geometry(score(page)))
  })
  assert.ok(evidence.showcaseBase.nashvilleGap < 0, "The Nashville collision check must fail on the base")
  await session(candidate, 390, async (page) => {
    await upload(page, await showcase(page))
    const full = await geometry(score(page))
    checkShowcase(full)
    evidence.showcaseCandidate = collisions(full)
    assert.deepEqual(evidence.showcaseCandidate.failures, [])
    if (proof) await score(page).screenshot({ path: join(proof, "full-390.png") })
    evidence.editing = await checkEditing(page)
    await button(page, "Compact").click()
    await score(page).locator(".chord-symbol-compact").first().waitFor()
    for (const style of ["compact", "stock"]) {
      await page.getByRole("combobox", { name: "Chord symbols" }).selectOption(style)
      checkShowcase(await geometry(score(page)))
    }
    await button(page, "Full").click()
    await button(page, "Editor menu").click()
    await button(page, "Export PDF").click()
    const dialog = page.getByRole("dialog", { name: "Export PDF" })
    const svg = dialog.locator(".preview-page svg").first()
    await svg.waitFor()
    checkShowcase(await geometry(svg))
    const pending = page.waitForEvent("download")
    await button(dialog, "Download PDF").click()
    const download = await pending
    if (proof) await download.saveAs(join(proof, "stacked.pdf"))
    const bytes = await readFile(await download.path())
    assert.ok(bytes.subarray(0, 5).equals(Buffer.from("%PDF-")))
  })
  console.log(JSON.stringify(evidence, null, 2))
  console.log("Full, both Compact styles, optional and print render stacked text.")
} finally {
  await browser.close()
}
