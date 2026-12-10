import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { join, resolve } from "node:path"
import { rolldown } from "rolldown"

const origin = "http://localhost:5480"
const fonts = ["Petaluma", "PetalumaScript", "PetalumaText"]
assert.ok(process.env.CHORDEE_BROWSER_MODULES, "Set CHORDEE_BROWSER_MODULES to the optional runner node_modules")
export const runner = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), "runner.cjs"))
assert.equal(runner("./playwright/package.json").version, "1.64.1")

export const layoutSource = (name) => new URL(`../../src/lib/layout/parity/${name}`, import.meta.url)

export async function browserScript(input, name, plugins = []) {
  const bundle = await rolldown({ input, platform: "browser", plugins })
  try {
    const { output: [{ code }] } = await bundle.generate({ format: "iife", name, codeSplitting: false })
    return code
  } finally {
    await bundle.close()
  }
}

export async function withChromium(callback) {
  const { chromium } = runner("./playwright")
  const code = await browserScript(layoutSource("./snapshot.ts").pathname, "layoutSnapshot")
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    await page.route("**/*", (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== origin) return route.abort()
      if (url.pathname === "/") {
        const css = fonts.map((family) =>
          `@font-face{font-family:"${family}";src:url("/fonts/${family}.woff2")}`).join("")
        return route.fulfill({
          contentType: "text/html", body: `<!doctype html><style>${css}</style>`,
          headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
        })
      }
      if (fonts.some((family) => url.pathname === `/fonts/${family}.woff2`)) {
        return route.fulfill({ contentType: "font/woff2", path: resolve("public", "." + url.pathname) })
      }
      return route.abort()
    })
    await page.goto(origin)
    await page.evaluate(async (families) => {
      for (const family of families) {
        const [font] = await document.fonts.load(`16px "${family}"`, "A0\uE030")
        if (font?.status !== "loaded") throw new Error(`${family} did not load`)
      }
    }, fonts)
    await page.addScriptTag({ content: code })
    return { chromium: browser.version(), result: await callback(page) }
  } finally {
    await browser.close()
  }
}
