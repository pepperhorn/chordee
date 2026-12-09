import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
// Run against a local build. See check-editor-browser.md for Playwright setup.
const { chromium } = createRequire(process.env.CHORDEE_BROWSER_MODULES + '/package.json')('playwright')
const root = process.env.CHORDEE_PDF_PROOF ?? '/tmp/chordee-0022-proof'
const baseline = process.argv.includes('--baseline')
const longTitleOnly = process.argv.includes('--long-title-only')
const mode = baseline ? 'baseline' : 'candidate'
const origin = process.env.CHORDEE_PDF_URL ?? 'http://localhost:5420'
assert.ok(['localhost', '127.0.0.1'].includes(new URL(origin).hostname), 'Use a local preview')
const out = root + '/' + mode + '-replay'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const summary = {}
const button = (page, name) => page.getByRole('button', { name, exact: true })
async function openMenuFor(page, action) {
  if (await button(page, 'Editor menu').isVisible() && !await button(page, action).isVisible()) {
    await button(page, 'Editor menu').tap()
  }
}
async function openPdf(page) {
  await openMenuFor(page, 'Export PDF')
  await button(page, 'Export PDF').tap()
  const dialog = page.getByRole('dialog', { name: 'Export PDF' })
  await dialog.waitFor()
  return dialog
}
async function settings(dialog) {
  await dialog.getByLabel('Margin (inches)').fill('0.25')
  await button(dialog, '4').tap()
}
async function capture(page, dialog, label, download = true) {
  await dialog.locator('.preview-page-badge').first().waitFor().catch(async (error) => {
    throw new Error(await dialog.innerText(), { cause: error })
  })
  const read = async () => dialog.evaluate((el) => {
    const source = el.querySelector('.preview-svg-host-hidden svg')
    const outline = el.querySelector('.preview-margin-outline')
    const paper = el.querySelector('.preview-page')
    const scroll = el.querySelector('.preview-scroll')
    const svgPages = [...el.querySelectorAll('.preview-page svg.pdf-page-artwork')]
    const row = (line) => {
      const bars = [...line.querySelectorAll('.bar-group')].map((bar) => bar.dataset.measureId)
      const svg = line.ownerSVGElement
      const relativeToPage = svg.getScreenCTM().inverse()
      const toPage = (el, x, y) => new DOMPoint(x, y).matrixTransform(relativeToPage.multiply(el.getScreenCTM()))
      const painted = [...line.querySelectorAll('text,path,rect,line,polygon,circle')].filter((n) => {
        const cs = getComputedStyle(n)
        return cs.fill !== 'rgba(0, 0, 0, 0)' && cs.opacity !== '0'
      })
      const bounds = painted.map((n) => {
        const box = n.getBBox()
        const a = toPage(n, box.x, box.y)
        const b = toPage(n, box.x + box.width, box.y + box.height)
        return [a.x, a.y, b.x, b.y]
      })
      const ink = bounds.length ? [Math.min(...bounds.map((b)=>b[0])), Math.min(...bounds.map((b)=>b[1])), Math.max(...bounds.map((b)=>b[2])), Math.max(...bounds.map((b)=>b[3]))] : null
      const glyphs = [...line.querySelectorAll('.barline-glyph')]
      const edges = (glyphs.length ? [glyphs[0], glyphs.at(-1)] : []).map(el => {
        const box = el.getBBox()
        const { x, y } = toPage(el, Number(el.getAttribute('x')), box.y + box.height / 2)
        return [x, y]
      })
      return { count: bars.length, bars, ink, edges, scale: Number(line.dataset.printScale ?? 1), sections: [...line.querySelectorAll('.section-header')].map((s)=>s.textContent), glyphs: line.querySelectorAll('.barline-glyph').length }
    }
    return {
      form: { margin: el.querySelector('#pdf-margin').value, stepMismatch: el.querySelector('#pdf-margin').validity.stepMismatch },
      width: source?.getAttribute('width'), paper: [...paper.querySelectorAll('svg')].map((s) => s.getAttribute('viewBox')),
      margin: [outline.offsetLeft, outline.offsetTop, outline.offsetWidth],
      viewport: {
        cropBottom: paper.getBoundingClientRect().bottom - scroll.getBoundingClientRect().bottom,
        cropRight: paper.getBoundingClientRect().right - scroll.getBoundingClientRect().right,
        overflow: getComputedStyle(scroll).overflow,
        actualPageWidth: paper.getBoundingClientRect().width,
      },
      pageBodies: svgPages.map(s => new XMLSerializer().serializeToString(s.querySelector('.pdf-page-body'))),
      toolbar: el.querySelector('.preview-toolbar').textContent,
      source: [...(source?.querySelectorAll('.chart-line') ?? [])].map(row),
      pages: svgPages.map((s) => [...s.querySelectorAll('.chart-line')].map(row)),
      previewSelected: paper.querySelectorAll('[class*="--selected"], [class*="selection-highlight"]').length,
    }
  })
  await page.evaluate(() => document.fonts.ready)
  const data = await read()
  await dialog.screenshot({ path: out + '/' + label + '-preview.png' })
  if (download) {
    const event = page.waitForEvent('download', { timeout: 30_000 })
    await button(dialog, 'Download PDF').click()
    const download = await event.catch(async (error) => {
      const alerts = await dialog.getByRole('alert').allTextContents()
      throw new Error(`${label} did not download. ${alerts.join(' ')}`, { cause: error })
    })
    const pdf = out + '/' + label + '.pdf'
    await download.saveAs(pdf)
    await dialog.waitFor({ state: 'hidden' })
    const svgs = await page.evaluate(() => {
      const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
      return Promise.all(host.exportSvgs.splice(0))
    })
    for (const [i, svg] of svgs.entries()) {
      await writeFile(out + '/' + label + '-' + (i + 1) + '.svg', svg.replace(/data:[^,]+,[A-Za-z0-9+/=]+/g,'embedded-font'))
    }
    data.serialized = await page.evaluate((svgs) => svgs.map(svg => {
      const el = new DOMParser().parseFromString(svg, 'image/svg+xml')
      const body = el.querySelector('.pdf-page-body')
      return {
        title: el.querySelector('.chart-title')?.textContent,
        bars: el.querySelectorAll('.bar-group').length,
        sections: [...el.querySelectorAll('.section-header')].map(s => s.textContent),
        selected: el.querySelectorAll('[class*="--selected"], [class*="selection-highlight"]').length,
        body: body && new XMLSerializer().serializeToString(body),
        chords: [...el.querySelectorAll('.chord-symbol')].map(s => s.textContent),
        margins: el.querySelector('svg > g')?.getAttribute('transform'),
      }
    }), svgs)
    if (!baseline) {
      assert.deepEqual(data.serialized.map(s => s.body), data.pageBodies, 'Identical preview and download music SVG')
      assert.ok(data.serialized.every(s => s.margins === 'translate(18 18)'))
      assert.ok(data.serialized.every(s => s.selected === 0))
      assert.deepEqual(data.serialized.map(s => s.bars), data.pages.map(p => p.reduce((sum, row) => sum + row.count, 0)))
      const links = execFileSync('pdfinfo', ['-url', pdf], { encoding: 'utf8' })
      assert.match(links, /https:\/\/chordee\.app/)
    }
    for (const s of data.serialized) delete s.body
    data.pdfInfo = execFileSync('pdfinfo', [pdf], { encoding: 'utf8' }).split('\n').filter(l => /^(Pages|Page size):/.test(l))
    execFileSync('pdftoppm', ['-r', '144', '-png', pdf, out + '/' + label + '-raster'])
    if (!baseline) {
      data.raster = data.pages.map((rows, i) => inspectRaster(pdf, i + 1, rows))
    }
  }
  delete data.pageBodies
  summary[label] = data
}
// Inspect Poppler's actual download, including the outer barlines on every row.
function inspectRaster(pdf, page, rows) {
  const ppm = execFileSync('pdftoppm', ['-r', '144', '-f', String(page), '-l', String(page), pdf], { maxBuffer: 16 * 1024 * 1024 })
  const header = /^P6\s+(\d+)\s+(\d+)\s+255\n/.exec(ppm.subarray(0, 80).toString())
  const [, w, h] = header
  const width = Number(w), height = Number(h)
  const pixels = ppm.subarray(header[0].length)
  const dark = (x, y) => {
    const i = (y * width + x) * 3
    return Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 190
  }
  let left = width, right = -1, top = height, bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!dark(x, y)) continue
      left = Math.min(left, x); right = Math.max(right, x)
      top = Math.min(top, y); bottom = Math.max(bottom, y)
    }
  }
  assert.ok(left >= 35 && right <= width - 35 && top >= 35 && bottom <= height - 35,
    `Page ${page} includes ink outside the 18 pt margin: ${[left, top, right, bottom]}`)
  for (const row of rows) {
    for (const [xPt, yPt] of row.edges) {
      const [x, y] = [Math.round(xPt * 2), Math.round(yPt * 2)]
      let hits = 0
      for (let dy = -18; dy <= 18; dy++) {
        if (Array.from({ length: 17 }, (_, dx) => dark(x - 8 + dx, y + dy)).some(Boolean)) hits++
      }
      assert.ok(hits >= 12, `Page ${page} missing a barline at ${xPt}, ${yPt}`)
    }
  }
  // The vector overlay reserves a 40pt square at the bottom right.
  let qrInk = 0
  for (let y = height - 132; y < height - 60; y++) {
    for (let x = width - 112; x < width - 40; x++) if (dark(x, y)) qrInk++
  }
  assert.ok(qrInk > 1200, 'Brand QR is present in the downloaded raster')
  return { boundsPt: [left, top, right, bottom].map(n => n / 2), qrInk }
}

async function exportJson(page) {
  await openMenuFor(page, 'Export JSON')
  const downloaded = page.waitForEvent('download')
  await button(page, 'Export JSON').tap()
  return JSON.parse(await readFile(await (await downloaded).path(), 'utf8'))
}

async function importJson(page, name, chart) {
  await openMenuFor(page, 'Import')
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Import').tap()
  await (await chooser).setFiles({ name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chart)) })
}

async function denseFixture(page) {
  const sample = await exportJson(page)
  const dense = structuredClone(sample)
  Object.assign(dense.meta, { title: 'Dense PDF proof', notationDisplay: 'both', showClef: true, clefDisplay: 'eachLine' })
  dense.sections = [dense.sections[0]]
  Object.assign(dense.sections[0], {
    name: 'A longer section annotation to measure in print',
    rehearsalMark: 'Refrain',
    navigation: { type: 'dsCoda' },
    measures: Array.from({ length: 45 }, (_, i) => {
      const source = structuredClone(sample.sections[0].measures[i % 8])
      source.id = 'dense-' + i
      source.barlineStart = i === 0 ? 'repeatStart' : 'single'
      source.barlineEnd = i === 44 ? 'repeatEnd' : 'single'
      if (i === 5) source.timeSignature = { beats: 12, beatUnit: 8 }
      source.beats.forEach((beat, b) => {
        beat.id = `${i}-beat-${b}`
        beat.slots[0].id = `${i}-slot-${b}`
        if (b === 0 || b === 2) beat.slots[0].chord = {
          root: 'Bb', quality: 'dom7', bass: 'F', extensions: ['b9'],
        }
        if (b === 1 && i % 4 === 1) beat.lyrics = 'wide annotation'
        if (b === 1) beat.dynamics = 'sforzando'
      })
      return source
    }),
  })
  await importJson(page, 'dense.json', dense)
  const editor = page.getByRole('img', { name: 'Chord chart: Dense PDF proof' })
  await editor.waitFor()
  if (await button(page, 'Import').isVisible()) await button(page, 'Editor menu').tap()
  await editor.locator('.slot-hit-area').first().tap()
  const getEditor = () => editor.evaluate(el => ({
    bars: [...el.querySelectorAll('.bar-group')].map(bar => bar.dataset.measureId),
    selection: [...el.querySelectorAll('.slot-group--selected')].map(slot => slot.dataset.slotId),
    geometry: [el.getAttribute('width'), el.getAttribute('height'), el.parentElement.style.transform],
    lines: [...el.querySelectorAll('.chart-line')].map(line => line.getAttribute('transform')),
  }))
  const before = await getEditor()
  assert.deepEqual(before.selection, ['0-slot-0'])
  let dialog = await openPdf(page)
  await settings(dialog)
  await dialog.getByLabel('Copyright (optional)').fill('© 2026 local fixture')
  const allow = dialog.getByRole('checkbox', { name: 'Allow scaling' })
  assert.equal(await allow.isChecked(), false)
  await dialog.getByRole('status').filter({ hasText: 'fit fewer than 4' }).waitFor().catch(async (error) => {
    throw new Error((await dialog.getByRole('alert').allTextContents()).join(', '), { cause: error })
  })
  await capture(page, dialog, 'dense-off', false)
  await allow.check()
  await dialog.getByRole('status').filter({ hasText: 'scaled in the PDF' }).waitFor().catch(async (error) => {
    throw new Error((await dialog.getByRole('alert').allTextContents()).join(', '), { cause: error })
  })
  await capture(page, dialog, 'dense-on', false)
  const off = summary['dense-off'].pages.flat().filter(r => r.count)
  const on = summary['dense-on'].pages.flat().filter(r => r.count)
  assert.ok(off.every(r => r.scale === 1) && off.some(r => r.count < 4))
  assert.deepEqual(on.map(r => r.count), [...Array(11).fill(4), 1])
  assert.ok(on.some(r => r.scale < 1) && on.at(-1).scale === 1)
  assert.deepEqual(on.flatMap(row => row.bars), before.bars)
  assert.ok(summary['dense-on'].pages.length > 1)
  await button(dialog, '100%').tap()
  await capture(page, dialog, 'dense-zoom', false)
  assert.deepEqual(summary['dense-zoom'].pages.map(p => p.map(r => r.scale)), summary['dense-on'].pages.map(p => p.map(r => r.scale)))
  assert.match(summary['dense-zoom'].toolbar, /Preview 100%/)
  await button(dialog, 'Fit').tap()
  await allow.uncheck()
  await dialog.getByRole('status').filter({ hasText: 'fit fewer than 4' }).waitFor()
  await capture(page, dialog, 'dense-off-again', false)
  assert.deepEqual(summary['dense-off-again'].pages.map(p => p.map(r => r.bars)), summary['dense-off'].pages.map(p => p.map(r => r.bars)))
  await allow.check()
  await dialog.getByRole('status').filter({ hasText: 'scaled in the PDF' }).waitFor()
  await capture(page, dialog, 'dense-a4', true)
  assert.deepEqual(await getEditor(), before)
  assert.deepEqual((await exportJson(page)).sections, dense.sections)
  dialog = await openPdf(page)
  await settings(dialog)
  await dialog.getByRole('combobox', { name: 'Paper size' }).tap()
  await page.getByRole('option', { name: /Letter/ }).tap()
  await button(dialog, 'Landscape').tap()
  await button(dialog, 'Equal').tap()
  await dialog.getByRole('checkbox', { name: 'Allow scaling' }).check()
  await capture(page, dialog, 'dense-letter-landscape')
  assert.match(summary['dense-letter-landscape'].pdfInfo.join(' '), /792 x 612 pts/)
  assert.deepEqual((await getEditor()).bars, before.bars)
}
async function openFixture(url, width, height, mobile = true) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: mobile, hasTouch: true, serviceWorkers: 'block',
  })
  const local = new URL(url)
  assert.ok(['localhost', '127.0.0.1'].includes(local.hostname), 'Use a local preview')
  await context.route('**/*', route => new URL(route.request().url()).origin === local.origin ? route.continue() : route.abort())
  await context.addInitScript(() => {
    const original = URL.createObjectURL
    const host = /** @type {Window & { exportSvgs: Promise<string>[] }} */ (window)
    host.exportSvgs = []
    URL.createObjectURL = function(blob) {
      if (blob.type.startsWith('image/svg+xml')) host.exportSvgs.push(blob.text())
      return original.call(this, blob)
    }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  await page.goto(url)
  return { page, context }
}

async function longTitleCase() {
  const { page, context } = await openFixture(origin, 390, 844)
  try {
    await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
    const chart = await exportJson(page)
    chart.meta.title = 'Autumn Leaves — ' + 'W'.repeat(40)
    await importJson(page, 'long-title.json', chart)
    await page.getByRole('img', { name: `Chord chart: ${chart.meta.title}` }).waitFor()

    const dialog = await openPdf(page)
    await dialog.getByLabel('Margin (inches)').fill('0.25')
    await button(dialog, 'Auto').tap()
    assert.equal(await dialog.getByRole('checkbox', { name: 'Allow scaling' }).isDisabled(), true)
    await dialog.locator('.preview-page .chart-header').waitFor().catch(async (error) => {
      throw new Error((await dialog.getByRole('alert').allTextContents()).join(', '), { cause: error })
    })
    const titleScale = Number(await dialog.locator('.preview-page .chart-header').getAttribute('data-print-scale'))
    assert.ok(titleScale > 0 && titleScale < 1, 'Fit only the long header')
    await capture(page, dialog, 'long-title-auto')
    const result = summary['long-title-auto']
    assert.ok(result.pages.flat().filter(row => row.count).every(row => row.scale === 1))
    assert.equal(result.serialized[0].title, chart.meta.title)
    assert.equal(result.serialized.reduce((total, page) => total + page.bars, 0), 16)
    result.titleScale = titleScale
  } finally {
    await context.close()
  }
}

async function selectionCases(url) {
  const { page, context } = await openFixture(url, 1280, 800, false)
  const editor = page.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
  await editor.waitFor()
  // No control creates a bare measure/beat selection. Seed only the local
  // dev store, then drive the actual PDF dialog and download for each case.
  const rasterHashes = []
  for (const type of ['measure', 'beat', 'slot']) {
    const before = await page.evaluate(async type => {
      const { useChartStore } = await import(new URL('/src/lib/store.ts', location.href).href)
      const store = useChartStore.getState()
      const section = store.chart.sections[0]
      const measure = section.measures[0]
      const beat = measure.beats[0]
      store.setEditMode(type === 'beat' ? 'rhythm' : 'chord')
      store.setSelection({
        type, sectionId: section.id, measureId: measure.id,
        beatId: type === 'measure' ? undefined : beat.id,
        slotId: type === 'slot' ? beat.slots[0].id : undefined,
      })
      return { selection: useChartStore.getState().ui.selection, chart: store.chart }
    }, type)
    await editor.locator('.bar-group--selected').waitFor()
    if (type === 'measure') assert.equal(await editor.locator('.bar-selection-highlight').count(), 1)
    if (type === 'beat') assert.equal(await editor.locator('.beat-group--selected').count(), 1)
    if (type === 'slot') assert.equal(await editor.locator('.slot-group--selected .chord-symbol').count(), 0)
    const dialog = await openPdf(page)
    await settings(dialog)
    const label = 'desktop-' + type
    await capture(page, dialog, label)
    assert.equal(summary[label].previewSelected, 0)
    assert.equal(summary[label].serialized.reduce((total, p) => total + p.bars, 0), 16)
    assert.equal(summary[label].serialized[0].chords[0], 'Cm7')
    const after = await page.evaluate(async () => {
      const { useChartStore } = await import(new URL('/src/lib/store.ts', location.href).href)
      const state = useChartStore.getState()
      return { selection: state.ui.selection, chart: state.chart }
    })
    assert.deepEqual(after, before)
    rasterHashes.push(createHash('sha256').update(await readFile(out + '/' + label + '-raster-1.png')).digest('hex'))
  }
  assert.equal(new Set(rasterHashes).size, 1, 'Printed ink is independent of editor selection')
  await context.close()
}

try {
  for (const [width, height] of longTitleOnly ? [] : [[320, 568], [390, 844]]) {
    const { page, context } = await openFixture(origin, width, height)
    const score = page.getByRole('img', { name: 'Chord chart: Autumn Leaves' })
    await score.waitFor()
    if (baseline) {
      const initial = await openPdf(page)
      await capture(page, initial, width+'-auto')
    }
    await score.locator('.section-rehearsal-label').first().tap()
    await score.locator('.section-header--selected').waitFor()
    let dialog = await openPdf(page)
    await settings(dialog)
    await capture(page, dialog, width+'-section')
    assert.equal(await score.locator('.section-header--selected').count(), 1)
    if (!baseline) {
      assert.deepEqual(summary[width+'-section'].pages.flat().filter(r=>r.count).map(r=>r.count),[4,4,4,4])
      assert.equal(summary[width+'-section'].previewSelected,0)
      assert.deepEqual(summary[width+'-section'].serialized.map(s=>s.bars),[16])
      assert.deepEqual(summary[width+'-section'].serialized.map(s=>s.sections),[['A','B']])
      assert.ok(!summary[width+'-section'].form.stepMismatch)
      assert.ok(summary[width+'-section'].viewport.cropRight <= 0)
      assert.equal(summary[width+'-section'].viewport.overflow, 'auto')
      assert.equal(summary[width+'-section'].form.margin, '0.25')
      if (width === 390) await denseFixture(page)
    }
    await context.close()
  }
  if (!baseline) await longTitleCase()
  if (!baseline && !longTitleOnly && process.env.CHORDEE_PDF_DEV_URL) await selectionCases(process.env.CHORDEE_PDF_DEV_URL)
  if (baseline) {
    const rows = summary['390-section'].source.filter(r=>r.count)
    assert.ok(rows.some(r=>r.count!==4))
    assert.ok(summary['390-section'].serialized.flatMap(s=>s.sections).length<2)
    for (const width of [320, 390]) {
      const observed = summary[width + '-section']
      assert.ok(observed.form.stepMismatch && observed.previewSelected > 0)
      assert.ok(observed.viewport.cropBottom > 100 && observed.viewport.overflow === 'hidden')
      if (width === 390) assert.ok(observed.viewport.cropRight > 0)
    }
  }
} finally {
  await writeFile(out+'/summary.json',JSON.stringify(summary,null,2))
  await browser.close()
}
