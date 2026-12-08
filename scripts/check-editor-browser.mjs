// Run after npm run check:docs. See check-editor-browser.md for the optional runner.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { networkInterfaces } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

const dist = resolve(process.env.CHORDEE_DIST ?? 'dist')
const proof = resolve(process.env.CHORDEE_BROWSER_PROOF ?? '/tmp/chordee-editor-browser')
const port = Number(process.env.CHORDEE_BROWSER_PORT ?? 5293)
const origin = `http://localhost:${port}`
const fonts = ['Bravura', 'BravuraText', 'Petaluma', 'PetalumaScript', 'PetalumaText']
  .map((name) => `/fonts/${name}.woff2`)
const accidentals = [['Natural', '\uE261'], ['Sharp', '\uE262'], ['Flat', '\uE260']]
const mime = {
  '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
let offline = false
const served = []
const server = createServer(async (req, res) => {
  const path = new URL(req.url, origin).pathname
  const dest = req.headers['sec-fetch-dest']
  const row = { path, method: req.method, dest, offline }
  served.push(row)
  if (offline) {
    req.socket.destroy()
    return
  }
  try {
    let file = resolve(dist, '.' + path)
    if (file !== dist && !file.startsWith(dist + sep)) return res.writeHead(404).end()
    if (/^\/c\/[a-z0-9]+\/?$/i.test(path)) file = join(dist, 'index.html')
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html')
    const raw = await readFile(file)
    const ext = extname(file)
    const gzip = /\.(?:html|js|css|svg)$/.test(ext) && req.headers['accept-encoding']?.includes('gzip')
    const body = gzip ? gzipSync(raw) : raw
    Object.assign(row, { status: 200, raw: raw.length, transfer: req.method === 'HEAD' ? 0 : body.length })
    res.writeHead(200, {
      'Content-Type': mime[ext] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "connect-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:;",
      ...(gzip && { 'Content-Encoding': 'gzip' }),
    }).end(req.method === 'HEAD' ? undefined : body)
  } catch {
    row.status = 404
    res.writeHead(404).end()
  }
})
await readFile(join(dist, 'index.html'))
await new Promise((ok, reject) => server.listen(port, '0.0.0.0', ok).once('error', reject))
if (process.argv.includes('--serve')) {
  console.log(origin)
} else {
  try {
    await checkEditor()
  } finally {
    server.closeAllConnections()
    server.close()
  }
}

async function checkEditor() {
  assert.ok(process.env.CHORDEE_BROWSER_MODULES, 'Set CHORDEE_BROWSER_MODULES to the optional runner node_modules')
  const require = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), 'runner.cjs'))
  assert.equal(require('./playwright/package.json').version, '1.64.1')
  const { chromium } = require('./playwright')
  await mkdir(proof, { recursive: true })
  const browser = await chromium.launch()
  const evidence = { chromium: browser.version(), viewports: [] }
  try {
    if (process.argv.includes('--http-only')) {
      const http = await checkHttpNewChart(browser)
      await writeFile(join(proof, 'http-new-chart.json'), JSON.stringify(http, null, 2) + '\n')
      console.log(JSON.stringify(http, null, 2))
      return
    }
    const desktop = await browser.newContext({ deviceScaleFactor: 2, locale: 'en-AU' })
    desktop.setDefaultTimeout(8000)
    await blockExternal(desktop)
    await desktop.addInitScript(() => {
      const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
      host.exportSvgs = []
      const createObjectURL = URL.createObjectURL.bind(URL)
      URL.createObjectURL = (blob) => {
        if (blob.type === 'image/svg+xml;charset=utf-8') host.exportSvgs.push(blob.text())
        return createObjectURL(blob)
      }
    })
    const page = await desktop.newPage()
    await openSample(page, 1280, 800)
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    const cold = served.filter((row) => /\/_astro\/.*\.js$/.test(row.path))
    assert.ok(cold.some((row) => row.dest === 'script'))
    assert.ok(cold.some((row) => row.dest === 'empty'))
    assert.ok(!served.some((row) => pdfChunk(row.path)), 'Cold editor/install requested PDF')
    assert.ok(!served.some((row) => fonts.includes(row.path) && row.dest === 'empty'), 'Worker install fetched a notation font')
    const sizes = (rows) => Object.values(Object.fromEntries(rows.map((row) => [row.path, row])))
      .reduce((sum, row) => ({ raw: sum.raw + row.raw, gzip: sum.gzip + row.transfer }), { raw: 0, gzip: 0 })
    evidence.cold = { window: sizes(cold.filter((row) => row.dest === 'script')), union: sizes(cold), requests: served.slice() }

    for (const [width, height] of [[1280, 800], [1366, 768], [1440, 900]]) {
      await page.setViewportSize({ width, height })
      const row = await page.evaluate(() => ({
        width: innerWidth, height: innerHeight, document: document.documentElement.scrollWidth,
        toolbar: document.querySelector('.toolbar').scrollWidth,
      }))
      assert.equal(row.document, width)
      assert.equal(row.toolbar, width)
      const account = await box(button(page, 'Sign in'))
      const playback = await box(button(page, 'Playback settings'))
      assert.ok(account.x + account.width <= width && playback.x + playback.width <= width)
      evidence.viewports.push({ ...row, account, playback })
    }
    await page.setViewportSize({ width: 1280, height: 800 })
    await button(page, 'Playback settings').click()
    await page.getByText('Chord Playback', { exact: true }).waitFor()
    await button(page, 'Playback settings').click()
    await button(page, 'View options').click()
    await button(page, 'Zoom In').click()
    await isFocused(button(page, 'Zoom In'))
    await page.keyboard.press('Escape')
    await isFocused(button(page, 'View options'))

    const panel = page.locator('.properties-panel')
    for (const label of ['Key', 'Tempo', 'Title', 'Subtitle', 'Composer', 'Arranger', 'Copyright', 'Footer Text', 'Style', 'Clef']) {
      await panel.getByLabel(label, { exact: true }).waitFor()
    }
    await panel.getByRole('tab', { name: 'Layout' }).click()
    for (const label of ['Bars Per Line', 'Justification', 'Chord', 'Chord color', 'Clef & Key Sig']) {
      await panel.getByLabel(label, { exact: true }).waitFor({ state: 'attached' })
    }
    await button(panel, 'Flat').click()
    await panel.getByLabel('Fill color', { exact: true }).waitFor({ state: 'attached' })
    await select(panel, 'Bars Per Line', /Fixed/)
    await panel.getByLabel('Measures Per Line', { exact: true }).waitFor()
    await select(panel, 'Bars Per Line', 'Auto')

    const score = page.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
    const bars = score.locator('.bar-group')
    const slots = score.locator('.slot-hit-area')
    const chartActions = page.locator('.section-bar-actions')
    const addA = button(page, 'Add bar to section A')
    const removeA = button(page, 'Remove last bar from section A')
    const addB = button(page, 'Add bar to section B')
    const removeB = button(page, 'Remove last bar from section B')
    assert.equal(await score.locator('button').count(), 0)
    assert.equal(await chartActions.count(), 2)
    await panel.getByRole('tab', { name: 'Tools' }).click()
    await slots.first().click()
    for (const label of ['Name', 'Rehearsal Mark', 'Navigation', 'Start Barline', 'End Barline', 'Dynamics', 'Lyrics']) {
      await panel.getByLabel(label, { exact: true }).waitFor()
    }
    const divisions = panel.getByRole('group', { name: 'Division', exact: true })
    for (const name of ['Whole note', 'Half note', 'Quarter note', 'Eighth note', 'Sixteenth note', 'Thirty-second note']) {
      await button(divisions, name).waitFor()
    }
    assert.equal(await button(divisions, 'Quarter note').getAttribute('aria-pressed'), 'true')
    await score.locator('.section-rehearsal-label').first().click()
    await panel.getByLabel('Time Signature', { exact: true }).waitFor()
    await slots.first().click()
    await score.focus()
    await page.keyboard.press('Tab')
    assert.equal(await bars.nth(1).locator('.slot-group--selected').count(), 1)
    await score.focus()
    await page.keyboard.press('Shift+Tab')
    assert.equal(await bars.first().locator('.slot-group--selected').count(), 1)
    await score.focus()
    await page.keyboard.press('Shift+Tab')
    await page.waitForFunction(() => document.activeElement?.id !== 'chart-area')
    await slots.last().click()
    await score.focus()
    await page.keyboard.press('Tab')
    await isFocused(addA)
    await page.keyboard.press('Enter')
    await count(bars, 17, page)
    await page.keyboard.press('Tab')
    await isFocused(removeA)
    const selectedSlot = await score.locator('.slot-group--selected').getAttribute('data-slot-id')
    await page.keyboard.press('ArrowLeft')
    await isFocused(removeA)
    assert.equal(await score.locator('.slot-group--selected').getAttribute('data-slot-id'), selectedSlot)
    await page.keyboard.press('Space')
    await count(bars, 16, page)
    await page.keyboard.press('Tab')
    await isFocused(addB)
    await page.keyboard.press('Shift+Tab')
    await isFocused(removeA)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await count(bars, 17, page)
    await page.keyboard.press('Tab')
    await isFocused(removeB)
    await page.keyboard.press('Space')
    await count(bars, 16, page)
    evidence.keyboard = 'Canvas next/previous and exit at both boundaries; A/B actions Tab, Shift+Tab, Enter and Space; ArrowLeft respects control focus; named divisions; 16 → 17 → 16 in each section'

    const jsonEvent = page.waitForEvent('download')
    await button(page, 'Export JSON').click()
    const importedJson = JSON.parse(await readFile(await (await jsonEvent).path(), 'utf8'))

    // Cold offline retry uses the same window and a real edit that must survive.
    const title = panel.getByLabel('Title', { exact: true })
    await panel.getByRole('tab', { name: 'Chart' }).click()
    await title.fill('Autumn Leaves offline draft')
    offline = true
    const desktopPdf = button(page, 'Export PDF')
    await desktopPdf.click()
    await page.getByRole('status').filter({ hasText: 'Reconnect and try again' }).waitFor()
    assert.equal(await title.inputValue(), 'Autumn Leaves offline draft')
    assert.equal(await page.getByRole('dialog', { name: 'Export PDF' }).count(), 0)
    assert.ok(!served.some((row) => pdfChunk(row.path)), 'Cold offline attempt tried dynamic import')
    offline = false
    await title.fill('Autumn Leaves')
    const dialog = await openPdf(page)
    assert.equal(await dialog.locator('.section-bar-actions, .bar-controls').count(), 0)
    await dialog.getByLabel('Paper size', { exact: true }).waitFor()
    assert.equal(await bg(dialog), 'rgb(255, 255, 255)')
    await page.keyboard.press('Tab')
    assert.equal(await dialog.evaluate((el) => el.contains(document.activeElement)), true)
    await page.keyboard.press('Escape')
    await isFocused(desktopPdf)
    const online = await downloadPdf(page, await openPdf(page), 'online')
    await isFocused(desktopPdf)

    const cache = await page.evaluate(async (paths) => {
      const stored = await caches.open('chordee-notation-fonts-v1')
      return Promise.all(paths.map(async (path) => {
        const response = await stored.match(path)
        if (!response) return { path }
        const bytes = await response.arrayBuffer()
        const sha = await crypto.subtle.digest('SHA-256', bytes)
        return { path, bytes: bytes.byteLength, sha256: Array.from(new Uint8Array(sha), (byte) => byte.toString(16).padStart(2, '0')).join('') }
      }))
    }, fonts)
    for (const font of cache) {
      const bytes = await readFile(join(dist, font.path))
      assert.deepEqual(font, { path: font.path, bytes: bytes.length, sha256: digest(bytes) })
    }
    const requests = []
    page.on('response', (res) => {
      const path = new URL(res.url()).pathname
      if (fonts.includes(path) || pdfChunk(path)) requests.push({ path, status: res.status(), worker: res.fromServiceWorker() })
    })
    const beforeOfflineReload = served.length
    offline = true
    await page.reload()
    await score.waitFor()
    assert.ok(await page.evaluate(() => !!navigator.serviceWorker.controller))
    const warmDialog = await openPdf(page)
    const warm = await downloadPdf(page, warmDialog, 'warm-offline')
    await isFocused(desktopPdf)
    assert.ok(requests.some(({ path, status, worker }) => pdfChunk(path) && status === 200 && worker))
    assert.deepEqual([...new Set(requests.filter(({ status, worker }) => status === 200 && worker).map(({ path }) => path).filter((path) => fonts.includes(path)))].sort(), fonts)
    const offlineServerRequests = served.slice(beforeOfflineReload)
    assert.ok(offlineServerRequests.every(({ path, status, offline }) => path === '/sw.js' && !status && offline),
      'Only failed browser worker update checks may hit the offline server')
    const pageHashes = await comparePages(online.file, warm.file, online.pages)
    for (const run of [online, warm]) {
      assert.equal(run.pages, pageHashes.length)
      assert.deepEqual(run.embeddedFonts, Object.fromEntries(cache.map(({ path, sha256 }) => [path.split('/').at(-1).slice(0, -6), sha256])))
      assert.ok(run.notationGlyphs > 0)
    }
    evidence.export = {
      online, warm, fonts: cache, offlineResponses: requests, offlineServerRequests, pageHashes,
      coldRetry: 'Offline prompt preserved edited title, then export opened without a page reload',
    }
    await page.evaluate(async (path) => {
      const cache = await caches.open('chordee-notation-fonts-v1')
      await cache.delete(path)
    }, '/fonts/BravuraText.woff2')
    await page.reload()
    const missingFontDialog = await openPdf(page)
    await button(missingFontDialog, 'Download PDF').click()
    await missingFontDialog.getByRole('alert').filter({ hasText: 'PDF notation fonts could not be loaded' }).waitFor()
    offline = false
    await downloadPdf(page, missingFontDialog, 'font-retry')
    evidence.export.fontRetry = 'Missing WOFF2 stayed in dialog with an alert; same-dialog retry downloaded after reconnection'

    const phone = await browser.newContext({ deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'en-AU' })
    phone.setDefaultTimeout(8000)
    await blockExternal(phone)
    const mobile = await phone.newPage()
    await openSample(mobile, 390, 844)
    const mobileScore = mobile.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
    const mobileBars = mobileScore.locator('.bar-group')
    await mobileScore.locator('.slot-hit-area').first().tap()
    const tools = mobile.locator('.mobile-keyboard')
    const root = button(tools, 'C', true)
    const maj7 = button(tools, 'maj7', true)
    const entryBounds = [await box(root), await box(maj7)]
    assert.equal(await tools.locator('.mobile-kb-tools').evaluate((el) => el.scrollTop), 0)
    assert.ok(entryBounds.every(({ y, height }) => y >= 0 && y + height <= 844))
    await root.tap()
    await maj7.tap()
    assert.equal((await mobileScore.locator('.chord-symbol').first().textContent()).trim(), 'Cmaj7')
    const menu = button(mobile, 'Editor menu')
    assert.ok((await box(menu)).width >= 44 && (await box(menu)).height >= 44)
    await menu.tap()
    await button(mobile, 'Undo').tap()
    assert.equal((await mobileScore.locator('.chord-symbol').first().textContent()).trim(), 'Cm7')
    const contrasts = []
    for (const theme of ['light', 'dark']) {
      assert.equal(await mobile.locator('html').getAttribute('data-theme'), theme)
      for (const label of ['Piano', 'Bass']) {
        const colors = await button(mobile, label).evaluate((el) => {
          const css = getComputedStyle(el)
          return [css.color, css.backgroundColor, el.getAttribute('aria-pressed')]
        })
        assert.equal(colors[2], 'true')
        const ratio = contrast(...colors)
        assert.ok(ratio >= 4.5)
        contrasts.push({ theme, label, ratio })
      }
      await button(mobile, 'Theme').tap()
      if (theme === 'dark') {
        await button(mobile, 'Theme').tap()
        await button(mobile, 'Theme').tap()
      }
    }
    await mobile.locator('.btn-new-score:visible').tap()
    const newDialog = mobile.getByRole('dialog')
    await newDialog.waitFor()
    assert.equal(await bg(newDialog), 'rgb(18, 18, 18)')
    await mobile.keyboard.press('Escape')
    await isFocused(menu)
    assert.equal(await menu.getAttribute('aria-expanded'), 'false')
    await mobileScore.locator('.slot-hit-area').first().tap()
    await button(mobile, 'Properties').tap()
    await tools.getByLabel('Lyrics', { exact: true }).waitFor()
    await button(mobile, 'Next beat').tap()
    await root.waitFor()
    assert.equal(await tools.locator('.mobile-kb-tools').evaluate((el) => el.scrollTop), 0)

    await button(mobile, 'Close tools').tap()
    const touchAdd = button(mobile, 'Add bar to section B')
    const touchRemove = button(mobile, 'Remove last bar from section B')
    const targets = [await hitTarget(touchAdd, 390, 844), await hitTarget(touchRemove, 390, 844)]
    const lastSlot = await box(mobileScore.locator('.slot-hit-area').last())
    assert.ok(targets.every(({ y }) => lastSlot.y + lastSlot.height <= y), 'Bar buttons overlap the score hit area')
    await mobile.screenshot({ path: join(proof, 'mobile-bar-actions.png') })
    await touchAdd.tap()
    await count(mobileBars, 17, mobile)
    await touchRemove.tap()
    await count(mobileBars, 16, mobile)

    await menu.tap()
    const mobilePdf = await openPdf(mobile)
    assert.equal(await bg(mobilePdf), 'rgb(18, 18, 18)')
    assert.equal(await bg(mobile.locator('.chart-container-wrap')), 'rgb(255, 255, 255)')
    assert.ok((await box(mobilePdf)).width <= 390)
    await button(mobilePdf, 'Cancel').tap()
    await isFocused(menu)
    evidence.phone = { entryBounds, targets, lastSlot, contrasts, pdfFocus: 'Editor menu', newChartFocus: 'Editor menu' }
    evidence.mobileRoot = await checkMobileRoot(mobile, importedJson)
    await panel.getByRole('tab', { name: 'Tools' }).click()
    evidence.compactAccidentals = await assertAccidentalGlyphs(panel.locator('.touch-controls'))

    for (const [width, height] of [[375, 667], [320, 568]]) {
      await openSample(mobile, width, height)
      await mobileScore.locator('.slot-hit-area').first().tap()
      await menu.tap()
      const barsChoice = button(mobile, 'Bars per line: 2')
      const barsHit = await hitTarget(barsChoice, width, height, 1)
      const pdfHit = await hitTarget(button(mobile, 'Export PDF'), width, height)
      await barsChoice.tap()
      await tools.waitFor()
      assert.equal(await mobileScore.locator('.slot-group--selected').count(), 1)
      await menu.tap()
      assert.equal(await barsChoice.getAttribute('aria-pressed'), 'true')
      const shortPdf = await openPdf(mobile)
      await button(shortPdf, 'Cancel').tap()
      await isFocused(menu)
      evidence.viewports.push({ width, height, barsHit, pdfHit })
    }
    await menu.tap()
    await mobile.locator('.btn-new-score:visible').tap()
    await button(mobile, /^Continue without saving/).tap()
    await mobile.getByRole('img', { name: 'Chord chart: Untitled' }).waitFor()
    const removeIntro = button(mobile, 'Remove last bar from section Intro')
    for (let remaining = 3; remaining >= 1; remaining--) {
      await removeIntro.tap()
      await count(mobile.locator('#chart-area .bar-group'), remaining, mobile)
    }
    assert.equal(await removeIntro.count(), 0)
    await isFocused(button(mobile, 'Add bar to section Intro'))
    await mobile.locator('#chart-area .slot-hit-area').first().tap()
    await assertQualityButtonsEnabled(tools, false)
    for (const [name] of accidentals) assert.equal(await button(tools, name).isDisabled(), true)
    await root.tap()
    await button(tools, 'Sharp').tap()
    await tools.getByText('C# → quality', { exact: true }).waitFor()
    assert.equal(await mobile.locator('#chart-area .chord-symbol').count(), 0)
    await button(tools, 'Next beat').tap()
    await assertQualityButtonsEnabled(tools, false)
    assert.equal(await mobile.locator('#chart-area .chord-symbol').count(), 0)
    evidence.mobileQuality = await checkMobileQuality(mobile, importedJson)

    const reader = await browser.newContext({ bypassCSP: true, serviceWorkers: 'block' })
    reader.setDefaultTimeout(8000)
    await blockExternal(reader, { ...importedJson, meta: { ...importedJson.meta, title: 'Read-only audition' } })
    const shared = await reader.newPage()
    await shared.goto(origin + '/c/readonly', { waitUntil: 'networkidle' })
    const sharedScore = shared.getByRole('img', { name: 'Chord chart: Read-only audition' })
    await sharedScore.waitFor()
    assert.equal(await sharedScore.locator('.bar-group').count(), 16)
    assert.equal(await shared.getByRole('button', { name: /Add bar to section|Remove last bar/ }).count(), 0)
    await shared.setViewportSize({ width: 390, height: 844 })
    await shared.reload()
    await sharedScore.locator('.slot-hit-area').first().click()
    const sharedTools = shared.locator('.mobile-keyboard')
    await assertQualityButtonsEnabled(sharedTools, false)
    for (const name of [...'CDEFGAB', ...accidentals.map(([name]) => name)]) {
      assert.equal(await button(sharedTools, name).isDisabled(), true)
    }
    await sharedTools.getByText('Current: Cm7', { exact: true }).waitFor()
    assert.equal((await sharedScore.locator('.chord-symbol').first().textContent()).trim(), 'Cm7')
    evidence.readOnly = '16-bar unsigned local share fixture; no section bar buttons; root, accidental and quality controls disabled on Cm7'
    evidence.plainHttp = await checkHttpNewChart(browser)
    await writeFile(join(proof, 'browser-evidence.json'), JSON.stringify(evidence, null, 2) + '\n')
    console.log(JSON.stringify(evidence, null, 2))
  } finally {
    await browser.close()
    await writeFile(join(proof, 'requests.json'), JSON.stringify(served, null, 2) + '\n')
  }
}

function qualityGroup(tools) {
  return tools.getByRole('group', { name: 'Quality', exact: true })
}

async function assertQualityButtonsEnabled(tools, enabled) {
  const buttons = qualityGroup(tools).getByRole('button')
  await buttons.first().waitFor()
  assert.equal(await buttons.count(), 12)
  assert.equal(await buttons.evaluateAll((nodes, expected) => nodes.every((node) =>
    node instanceof HTMLButtonElement && node.disabled === !expected
  ), enabled), true)
}

async function checkMobileQuality(page, sample) {
  await openSample(page, 390, 844)
  const tools = page.locator('.mobile-keyboard')
  const quality = qualityGroup(tools)
  const m7 = button(quality, 'm7')
  const maj7 = button(quality, 'maj7')
  const menu = button(page, 'Editor menu')
  const selectFirstSlot = (score) => score.locator('.slot-hit-area').first().tap()
  const selectedText = async () => (await page.locator('#chart-area .slot-group--selected .chord-symbol').textContent()).trim()

  const score = page.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
  await selectFirstSlot(score)
  assert.equal(await selectedText(), 'Cm7')
  await assertQualityButtonsEnabled(tools, true)
  assert.equal(await m7.getAttribute('aria-pressed'), 'true')
  await m7.tap()
  await menu.tap()
  assert.equal(await button(page, 'Undo').isDisabled(), true, 'Tapping the current quality created an undo entry')
  await menu.tap()

  await button(tools, 'D').tap()
  await button(tools, 'Flat').tap()
  await button(tools, '9').last().tap() // The second 9 belongs to Extensions.
  await maj7.tap()
  assert.equal(await selectedText(), 'Dbmaj7b9')
  await m7.tap()
  assert.equal(await selectedText(), 'Dbm7b9')
  assert.equal(await m7.getAttribute('aria-pressed'), 'true')
  await m7.tap()
  await menu.tap()
  await button(page, 'Undo').tap()
  await menu.tap()
  assert.equal(await selectedText(), 'Dbmaj7b9')
  assert.equal(await maj7.getAttribute('aria-pressed'), 'true')

  await button(tools, 'Next beat').tap()
  await tools.getByText('Inherited: Dbmaj7b9', { exact: true }).waitFor()
  await assertQualityButtonsEnabled(tools, false)
  await button(tools, 'G').tap()
  await tools.getByText('G → quality', { exact: true }).waitFor()
  assert.equal(await page.locator('#chart-area .slot-group--selected .chord-symbol').count(), 0)
  await button(tools, 'Next beat').tap()
  await tools.getByText('Current: F7', { exact: true }).waitFor()
  await button(tools, 'Previous beat').tap()
  await tools.getByText('Inherited: Dbmaj7b9', { exact: true }).waitFor()
  await assertQualityButtonsEnabled(tools, false)
  await button(tools, 'N.C.').tap()
  await assertQualityButtonsEnabled(tools, false)
  await button(tools, 'E').tap()
  assert.equal(await selectedText(), 'N.C.')
  await assertQualityButtonsEnabled(tools, true)
  await m7.tap()
  assert.equal(await selectedText(), 'Em7')

  // Inspect a real JSON export so flags hidden by the score formatter are covered.
  const fixture = structuredClone(sample)
  fixture.meta.title = 'Quality flags audition'
  const slot = fixture.sections[0].measures[0].beats[0].slots[0]
  slot.chord = { root: 'Db', quality: 'maj7', extensions: ['b9'], bass: 'Ab', bassOnly: true }
  slot.nashvilleChord = { degree: '4', quality: '7', extensions: ['#9'] }
  slot.slash = { articulation: 'accent', tied: true, rest: false, stem: true, stemDirection: 'down' }
  const imported = await importMobileChart(page, fixture, 'quality-flags.json')
  await selectFirstSlot(imported)
  assert.equal(await maj7.getAttribute('aria-pressed'), 'true')
  await m7.tap()
  const file = join(proof, 'mobile-quality-flags.json')
  const exported = await exportMobileChart(page, file)
  assert.deepEqual(exported.sections[0].measures[0].beats[0].slots[0], {
    ...slot,
    chord: { ...slot.chord, quality: 'min7' },
  })
  return {
    viewport: [390, 844],
    sequence: ['Dbmaj7b9', 'Dbm7b9', 'Dbm7b9 (same quality)', 'Dbmaj7b9 (one Undo)'],
    guards: 'Empty, inherited and N.C. slots require their own root. A rooted entry replaces N.C.',
    noOp: 'A tap on the active quality on clean history leaves Undo disabled',
    flags: file,
  }
}

async function checkMobileRoot(page, sample) {
  await openSample(page, 390, 844)
  const fixture = structuredClone(sample)
  fixture.meta.title = 'Root edits audition'
  const beats = fixture.sections[0].measures[0].beats
  beats[0].slots[0].chord = { root: 'Eb', quality: 'maj7', extensions: ['b9'] }
  const flagged = beats[2].slots[0]
  flagged.chord = { ...beats[0].slots[0].chord, bass: 'Ab', bassOnly: true }
  flagged.nashvilleChord = { degree: '4', quality: '7', extensions: ['#9'] }
  flagged.slash = { articulation: 'accent', tied: true, rest: false, stem: true, stemDirection: 'down' }

  const score = await importMobileChart(page, fixture, 'root-edits.json')
  const tools = page.locator('.mobile-keyboard')
  const key = (name) => button(tools, name)
  const menu = button(page, 'Editor menu')
  const editorMenu = page.locator('#editor-mobile-menu')
  const editorUndo = button(editorMenu, 'Undo')
  const chord = score.locator('.slot-group--selected .chord-symbol')
  const assertChord = async (expected, root, accidental) => {
    assert.equal((await chord.textContent()).trim(), expected)
    assert.equal((await tools.locator('.mobile-kb-nav-info').textContent()).trim(), expected)
    await tools.getByText(`Current: ${expected}`, { exact: true }).waitFor()
    assert.equal(await key(root).getAttribute('aria-pressed'), 'true')
    for (const [name] of accidentals) {
      assert.equal(await key(name).getAttribute('aria-pressed'), String(name === accidental))
    }
    assert.equal(await button(qualityGroup(tools), 'maj7').getAttribute('aria-pressed'), 'true')
  }
  const undo = async () => {
    await menu.tap()
    await editorUndo.tap()
    await menu.tap()
  }

  await score.locator('.slot-hit-area').first().tap()
  const glyphs = await assertAccidentalGlyphs(tools)
  for (const entry of glyphs) entry.target = await hitTarget(key(entry.name), 390, 844)
  await button(tools, 'B').locator('..').screenshot({ path: join(proof, 'mobile-accidental-keys.png') })
  await assertChord('Ebmaj7b9', 'E', 'Flat')
  await key('E').tap()
  await key('Flat').tap()
  await menu.tap()
  await editorUndo.tap()
  await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
  assert.equal(await editorUndo.isDisabled(), true)
  await button(editorMenu, 'Redo').tap()
  await score.waitFor()
  await menu.tap()

  await key('G').tap()
  await assertChord('Gmaj7b9', 'G', 'Natural')
  await key('G').tap()
  await key('Natural').tap()
  await undo()
  await assertChord('Ebmaj7b9', 'E', 'Flat')
  await key('G').tap()

  for (const [label, spelling] of [['Sharp', 'G#'], ['Flat', 'Gb']]) {
    await key(label).tap()
    await assertChord(`${spelling}maj7b9`, 'G', label)
    await key(label).tap()
    await key('G').tap()
    await undo()
    await assertChord('Gmaj7b9', 'G', 'Natural')
  }
  await key('Flat').tap()
  await key('Natural').tap()
  await assertChord('Gmaj7b9', 'G', 'Natural')
  await key('Natural').tap()
  await undo()
  await assertChord('Gbmaj7b9', 'G', 'Flat')

  await score.locator('.slot-hit-area').nth(2).tap()
  await key('A').tap()
  await key('Sharp').tap()
  const file = join(proof, 'mobile-root-flags.json')
  const exported = await exportMobileChart(page, file)
  const exportedSlots = exported.sections[0].measures[0].beats.map((beat) => beat.slots[0])
  assert.deepEqual(exportedSlots, beats.map(({ slots: [slot] }, index) => {
    if (index === 0) return { ...slot, chord: { ...slot.chord, root: 'Gb' } }
    if (index === 2) return { ...slot, chord: { ...slot.chord, root: 'A#' } }
    return slot
  }))
  return {
    viewport: [390, 844],
    glyphs,
    root: 'Ebmaj7b9 → Gmaj7b9 on G → Ebmaj7b9 on one Undo',
    accidentals: 'G → G# → Undo to G; G → Gb → Undo to G; Gb → G → Undo to Gb',
    noOp: 'Repeated active letters and accidentals leave Undo unchanged',
    draft: 'Empty and inherited slots stay unwritten after root taps; changing selection clears a draft. N.C. stays until a quality tap.',
    flags: file,
  }
}

async function assertAccidentalGlyphs(tools) {
  const rootRow = button(tools, 'B').locator('..')
  await rootRow.waitFor()
  assert.deepEqual((await rootRow.getByRole('button').allTextContents()).slice(-3), accidentals.map(([, glyph]) => glyph),
    'Keypad accidentals must display the score’s SMuFL glyphs')
  const evidence = []
  for (const [name, glyph] of accidentals) {
    const symbol = button(rootRow, name).locator('span[aria-hidden="true"]')
    assert.equal(await symbol.textContent(), glyph)
    const font = await symbol.evaluate(async (el) => {
      await document.fonts.ready
      const { fontFamily, fontSize } = getComputedStyle(el)
      const loaded = [...document.fonts].some((face) => face.family === 'Petaluma' && face.status === 'loaded')
      return { fontFamily, fontSize, loaded }
    })
    assert.match(font.fontFamily, /^Petaluma,/)
    assert.equal(font.loaded, true)
    evidence.push({ name, codepoint: `U+${glyph.codePointAt(0).toString(16).toUpperCase()}`, ...font })
  }
  return evidence
}

async function importMobileChart(page, chart, name) {
  const menu = button(page, 'Editor menu')
  await menu.tap()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Import').tap()
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chart)) })
  const score = page.getByRole('img', { name: `Chord chart: ${chart.meta.title}` })
  await score.waitFor()
  await menu.tap()
  return score
}

async function exportMobileChart(page, file) {
  await button(page, 'Editor menu').tap()
  const download = page.waitForEvent('download')
  await button(page, 'Export JSON').tap()
  await (await download).saveAs(file)
  return JSON.parse(await readFile(file, 'utf8'))
}

async function checkHttpNewChart(browser) {
  const host = process.env.CHORDEE_HTTP_HOST ?? Object.values(networkInterfaces()).flat()
    .find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address
  assert.ok(host, 'Set CHORDEE_HTTP_HOST to this machine’s non-loopback IPv4 address')
  const http = new URL(`http://${host}:${port}`).origin
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true,
    serviceWorkers: 'block',
  })
  context.setDefaultTimeout(8000)
  try {
    await blockExternal(context, undefined, http)
    const page = await context.newPage()
    const downloads = []
    const errors = []
    page.on('download', (download) => downloads.push(download))
    page.on('pageerror', (error) => errors.push(error.message))
    // This fixture blocks the audio sampler's external startup fetch.
    const unexpectedErrors = () => errors.filter((message) => message !== 'Failed to fetch')
    const sample = page.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
    const untitled = page.getByRole('img', { name: 'Chord chart: Untitled' })
    const dialog = page.getByRole('dialog', { name: 'Start a new chart?' })

    const openNew = async () => {
      await page.goto(http)
      await sample.waitFor()
      assert.equal(await sample.locator('.bar-group').count(), 16)
      await button(page, 'Editor menu').tap()
      await button(page, 'Listen ON').tap()
      await page.locator('.btn-new-score:visible').tap()
      await dialog.waitFor()
    }
    const editNew = async () => {
      await dialog.waitFor({ state: 'hidden' })
      await untitled.waitFor()
      assert.equal(await untitled.locator('.bar-group').count(), 4)
      await untitled.locator('.slot-hit-area').first().tap()
      const tools = page.locator('.mobile-keyboard')
      await button(tools, 'C').tap()
      await button(tools, 'maj7').tap()
      assert.equal((await untitled.locator('.chord-symbol').first().textContent()).trim(), 'Cmaj7')
    }

    await openNew()
    const capability = await page.evaluate(() => ({
      isSecureContext, randomUUID: typeof crypto.randomUUID, getRandomValues: typeof crypto.getRandomValues,
    }))
    assert.deepEqual(capability, { isSecureContext: false, randomUUID: 'undefined', getRandomValues: 'function' })
    await button(dialog, /^Continue without saving/).tap()
    assert.deepEqual(unexpectedErrors(), [])
    await editNew()
    assert.equal(downloads.length, 0)

    await openNew()
    const downloadEvent = page.waitForEvent('download')
    await button(dialog, /^Export current chart/).tap()
    assert.deepEqual(unexpectedErrors(), [])
    const backup = await downloadEvent
    assert.equal(backup.suggestedFilename(), 'Autumn Leaves.json')
    assert.equal(await backup.failure(), null)
    const backupPath = join(proof, 'http-new-chart-backup.json')
    await backup.saveAs(backupPath)
    const payload = JSON.parse(await readFile(backupPath, 'utf8'))
    assert.equal(payload.meta.title, 'Autumn Leaves')
    assert.equal(payload.sections.reduce((n, section) => n + section.measures.length, 0), 16)
    await editNew()
    assert.equal(downloads.length, 1)
    assert.deepEqual(unexpectedErrors(), [])
    return {
      origin: http, capability, viewport: [390, 844], discardDownloads: 0, exportDownloads: 1, backupPath,
      both: 'Populated Autumn Leaves → dialog closed → 4-bar Untitled → entered Cmaj7',
      blockedExternalFetchErrors: errors.length,
    }
  } finally {
    await context.close()
  }
}

function pdfChunk(path) { return /\/PdfExportDialog\.[\w-]+\.js$/.test(path) }
function button(scope, name, exact = true) { return scope.getByRole('button', { name, exact }) }
async function bg(locator) { return locator.evaluate((el) => getComputedStyle(el).backgroundColor) }
async function box(locator) {
  const rect = await locator.boundingBox()
  assert.ok(rect, 'Expected a rendered element')
  return rect
}
async function hitTarget(locator, width, height, minSize = 43.99) {
  await locator.scrollIntoViewIfNeeded()
  const r = await box(locator)
  assert.ok(r.width >= minSize && r.height >= minSize && r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height, JSON.stringify(r))
  assert.ok(await locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  }), 'Target is covered')
  return r
}
async function isFocused(locator) { await locator.and(locator.page().locator(':focus')).waitFor() }
async function count(locator, expected, page) {
  await page.waitForFunction(({ selector, expected }) => document.querySelectorAll(selector).length === expected,
    { selector: '#chart-area .bar-group', expected })
  assert.equal(await locator.count(), expected)
}
async function select(scope, label, option) {
  await scope.getByRole('combobox', { name: label, exact: true }).click()
  await scope.page().getByRole('option', { name: option, exact: true }).click()
}
async function openSample(page, width, height) {
  await page.setViewportSize({ width, height })
  await page.goto(origin)
  await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
}
async function openPdf(page) {
  await button(page, 'Export PDF').click()
  const dialog = page.getByRole('dialog', { name: 'Export PDF' })
  await dialog.locator('.preview-page-badge').first().waitFor()
  return dialog
}
async function downloadPdf(page, dialog, label) {
  const event = page.waitForEvent('download', { timeout: 30_000 })
  await button(dialog, 'Download PDF').click()
  const download = await event.catch(async (error) => {
    const messages = await dialog.getByRole('alert').allTextContents()
    throw new Error(`${label} PDF download did not complete${messages.length ? `: ${messages.join('; ')}` : ''}`, { cause: error })
  })
  assert.equal(download.suggestedFilename(), 'Autumn Leaves.pdf')
  assert.equal(await download.failure(), null)
  const file = join(proof, `${label}.pdf`)
  await download.saveAs(file)
  const bytes = await readFile(file)
  assert.match(bytes.subarray(0, 8).toString(), /^%PDF-1\./)
  const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' })
  const pages = Number(info.match(/^Pages:\s+(\d+)/m)?.[1])
  assert.ok(pages > 0)
  await dialog.waitFor({ state: 'hidden' })
  const svgs = await page.evaluate(() => {
    const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
    return Promise.all(host.exportSvgs.splice(0))
  })
  assert.equal(svgs.length, pages)
  const embeddedFonts = Object.fromEntries([...svgs[0].matchAll(/font-family:"(\w+)";src:url\(data:[^,]+,([A-Za-z0-9+/=]+)\)/g)]
    .map(([, name, data]) => [name, digest(Buffer.from(data, 'base64'))]))
  const notationGlyphs = svgs.join('').match(/[\uE000-\uF8FF]/g)?.length ?? 0
  return { file, bytes: bytes.length, pages, embeddedFonts, notationGlyphs, paper: info.match(/^Page size:\s+(.*)$/m)?.[1] }
}
async function comparePages(online, offlinePdf, pages) {
  const render = async (pdf, label) => {
    const prefix = join(proof, label)
    execFileSync('pdftoppm', ['-r', '120', '-png', pdf, prefix])
    const digits = String(pages).length
    return Promise.all(Array.from({ length: pages }, async (_, i) => {
      const page = String(i + 1).padStart(digits, '0')
      return digest(await readFile(`${prefix}-${page}.png`))
    }))
  }
  const onlinePages = await render(online, 'online-page')
  assert.deepEqual(await render(offlinePdf, 'offline-page'), onlinePages)
  return onlinePages
}
function contrast(foreground, background) {
  const luminance = (rgb) => rgb.match(/\d+/g).map(Number).map((n) => {
    const x = n / 255
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
  }).reduce((total, n, i) => total + n * [0.2126, 0.7152, 0.0722][i], 0)
  const [dark, light] = [luminance(foreground), luminance(background)].sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}
async function blockExternal(context, readOnlyFixture, allowedOrigin = origin) {
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === allowedOrigin) return route.continue()
    if (readOnlyFixture && url.origin === 'https://apps.pepperhorn.com' && url.pathname === '/items/shortcoder') {
      const headers = {
        'access-control-allow-origin': allowedOrigin,
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'content-type',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (route.request().method() === 'GET') {
        return route.fulfill({
          headers,
          json: { data: [{ id: 'fixture', code: 'readonly', visibility_at_create: 'public', anonymous_payload: readOnlyFixture }] },
        })
      }
    }
    return route.abort()
  })
}
