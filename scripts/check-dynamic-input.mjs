// Run against a local editor on port 5520 with the optional Playwright runner.
import assert from "node:assert/strict"
import { runner } from "./layout-parity/chromium.mjs"

const origin = process.env.CHORDEE_BROWSER_ORIGIN ?? "http://localhost:5520"
const { chromium } = runner("playwright")
const browser = await chromium.launch()
const page = await browser.newPage({
  viewport: { width: 390, height: 844 }, deviceScaleFactor: 2,
  isMobile: true, hasTouch: true, serviceWorkers: "block",
})
page.setDefaultTimeout(8000)
const score = page.locator("#chart-area")
const beat = score.locator(".beat-group").first()
const chord = beat.locator(".chord-symbol").first()
const glyph = beat.locator(".beat-dynamic-mark")
const input = page.getByRole("textbox", { name: "Dynamic marking" })
const button = (name) => page.getByRole("button", { name, exact: true })

async function openInput() {
  await page.keyboard.press("e")
  await input.and(page.locator(":focus")).waitFor()
  const size = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  assert.ok(size >= 16, `Focused dynamic input must be at least 16 px, got ${size} px`)
  return size
}

try {
  await page.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await page.goto(origin)
  await beat.waitFor()
  await page.evaluate(() => document.fonts.ready)
  console.log(JSON.stringify({ chromium: browser.version(), viewport: page.viewportSize(), touch: true }))
  await page.keyboard.press("Backslash")
  await chord.tap()
  await openInput()
  await page.keyboard.type("mf")
  await input.press("Enter")
  await input.waitFor({ state: "hidden" })

  for (const fixed of [false, true]) {
    if (fixed) {
      await score.locator(".chart-title").tap()
      await page.getByRole("tab", { name: "Layout" }).tap()
      await page.getByRole("combobox", { name: "Bars Per Line" }).tap()
      await page.getByRole("option", { name: /^Fixed/ }).tap()
      await page.getByRole("spinbutton", { name: "Measures Per Line" }).fill("4")
      await button("Collapse properties").tap()
    }
    const scale = await score.evaluate((svg) => svg.getScreenCTM().a)
    assert.ok(fixed ? scale > 0 && scale < 1 : scale === 1, `Unexpected chart scale ${scale}`)
    await chord.tap()
    const expected = fixed ? "ff" : "mf"
    assert.equal(await glyph.textContent(), expected)
    const fontSize = await openInput()
    assert.equal(await input.inputValue(), expected)
    const box = await input.boundingBox()
    const mark = await glyph.boundingBox()
    const dx = box.x - mark.x
    const dy = box.y - mark.y
    assert.ok(Math.abs(dx) <= 2 && Math.abs(dy) <= 2, `Input vs dynamic marking Δ ${dx}, ${dy}`)
    const visualFontSize = await input.evaluate((el) => {
      const { fontSize, transform } = getComputedStyle(el)
      return parseFloat(fontSize) * new DOMMatrixReadOnly(transform === "none" ? undefined : transform).a
    })
    const markFontSize = await glyph.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) * el.getScreenCTM().a)
    assert.ok(Math.abs(visualFontSize - markFontSize) < 0.1, `Input visual font ${visualFontSize} vs marking ${markFontSize}`)
    const committed = fixed ? "p" : "ff"
    await page.keyboard.type(committed)
    await input.press("Enter")
    await input.waitFor({ state: "hidden" })
    assert.equal(await glyph.textContent(), committed)
    await openInput()
    assert.equal(await input.inputValue(), committed)
    await page.keyboard.type("pp")
    assert.equal(await input.inputValue(), "pp")
    await input.press("Escape")
    await input.waitFor({ state: "hidden" })
    assert.equal(await glyph.textContent(), committed)
    console.log(JSON.stringify({ fixed, scale, fontSize, visualFontSize, markFontSize, dx, dy, committed, cancelled: "pp" }))
  }
} finally {
  await browser.close()
}
