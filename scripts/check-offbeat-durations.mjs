// Serve the built dispatch and candidate with check-editor-browser.mjs --serve.
// CHORDEE_BROWSER_MODULES=... node scripts/check-offbeat-durations.mjs BASE_URL CANDIDATE_URL PROOF_DIR
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const [baseline, candidate, proof] = process.argv.slice(2)
assert.ok(baseline && candidate && proof && process.env.CHORDEE_BROWSER_MODULES)
const require = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), 'runner.cjs'))
const { chromium } = require('./playwright')

const beat = (id, division = 'quarter', count = 1) => ({
  id, division, slots: Array.from({ length: count }, (_, i) => ({ id: id + '-' + i })),
})
const bar = (id, ...beats) => ({ id, beats })
const chart = {
  version: '1.0',
  meta: { id: 'dc5ccf5b-9407-4f37-a6b3-17711a55c024', title: 'Offbeat durations', key: 'C', measuresPerLine: 1 },
  sections: [{ id: 'A', name: 'A', measures: [
    bar('crossings', beat('a1'), { ...beat('a2'), lyrics: 'Under the hold', dynamics: 'mf' }, beat('a3'), beat('a4')),
    bar('shorter', beat('b1'), beat('b2'), beat('b3'), beat('b4')),
    bar('protected', beat('c1', 'eighth', 2), beat('c2'), beat('c3', 'eighth', 2), beat('c4')),
    { ...bar('meter', beat('d1'), beat('d2'), beat('d3', 'eighth', 2), beat('d4', 'eighth', 2)),
      timeSignature: { beats: 4, beatUnit: 8 } },
  ] }],
}
chart.sections[0].measures[0].beats[0].slots[0].chord = { root: 'C', quality: 'min7' }
chart.sections[0].measures[2].beats[1].slots[0].chord = { root: 'F', quality: 'dom7' }
chart.sections[0].measures[2].beats[3].slots[0].slash = { rest: true }

const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const scoreFor = (page, fixture) => page.getByRole('img', { name: 'Chord chart: ' + fixture.meta.title })
const slot = (score, id, index) => score.locator(`[data-beat-id="${id}"] .slot-group`).nth(index)
const rhythm = (page) => page.getByRole('group', { name: 'Note duration' })
const grid = (page) => page.getByRole('group', { name: 'Subdivision grid' })

async function contextFor(browser, url, width, height, share) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    serviceWorkers: 'block', bypassCSP: !!share,
  })
  context.setDefaultTimeout(8_000)
  await context.route('**/*', (route) => {
    const target = new URL(route.request().url())
    if (target.origin === new URL(url).origin) return route.continue()
    if (share && target.origin === 'https://apps.pepperhorn.com' && target.pathname === '/items/shortcoder') {
      const headers = { 'access-control-allow-origin': new URL(url).origin,
        'access-control-allow-methods': 'GET, OPTIONS', 'access-control-allow-headers': 'content-type' }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (route.request().method() === 'GET') return route.fulfill({
        headers, json: { data: [{ id: 'fixture', code: 'readonly', visibility_at_create: 'public', anonymous_payload: share }] },
      })
    }
    return route.abort()
  })
  await context.addInitScript(() => {
    window.pageSvgs = []
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type === 'image/svg+xml;charset=utf-8') window.pageSvgs.push(blob.text())
      return create(blob)
    }
  })
  return context
}

async function loadChart(page, chartOrFile) {
  const menu = button(page, 'Editor menu')
  await menu.tap()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Import').tap()
  const input = typeof chartOrFile === 'string'
    ? chartOrFile
    : { name: 'offbeat.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chartOrFile)) }
  await (await chooser).setFiles(input)
  await menu.tap()
}

async function select(score, id, index = 0) {
  const cell = slot(score, id, index)
  await cell.tap()
  await cell.and(score.locator('.slot-group--selected')).waitFor()
}

function readFigure(root) {
  const transform = (el, x, y) => {
    const { a, b, c, d, e, f } = el.getCTM()
    return [a * x + c * y + e, b * x + d * y + f]
  }
  const out = {}
  for (const group of root.querySelectorAll('[data-beat-id]')) {
    const cells = [...group.querySelectorAll('.slot-group')]
    const notes = cells.flatMap((cell, index) => {
      const slash = cell.querySelector('.slash-notehead')
      return slash ? [{ index, flags: 0, head: slash, stem: !!cell.querySelector('.slash-stem') }] : []
    })
    for (const note of group.querySelectorAll('.beamed-slash-note')) {
      notes.push({ index: +note.dataset.slotIndex, flags: +note.dataset.flagCount,
        printedFlag: note.querySelector('.slash-flag')?.textContent.codePointAt(0),
        head: note.querySelector('.beamed-slash-notehead'), stem: !!note.querySelector('.beamed-slash-stem') })
    }
    out[group.dataset.beatId] = {
      division: group.dataset.division,
      held: cells.flatMap((cell, index) => cell.dataset.held ? [index] : []),
      rests: group.querySelectorAll('.beamed-slash-rest, .slot-rest-symbol').length,
      ties: group.querySelectorAll('.slash-tie-arc').length,
      beamLevels: [...group.querySelectorAll('.beamed-slash-beam')].map((beam) => Number(beam.classList[1].split('-').at(-1))),
      notes: notes.sort((a, b) => a.index - b.index).map(({ head, ...data }) => {
        const { x1, x2, y1, y2 } = head
        const x = x1.baseVal.value * 0.2 + x2.baseVal.value * 0.8
        const y = y1.baseVal.value * 0.2 + y2.baseVal.value * 0.8
        return { ...data, pixel: transform(head, x, y) }
      }),
      heldX: cells.flatMap((cell, index) => {
        const neighbor = cells[index + 1] ?? cells[index - 1]
        if (!cell.dataset.held || !neighbor) return []
        const [x] = transform(cell, 0, 0)
        return [x + Math.abs(transform(neighbor, 0, 0)[0] - x) / 2]
      }),
    }
  }
  return out
}

const expected = {
  a1: [[0, 1], [1, 0]], a2: [[1, 1]], a3: [[0, 1], [1, 0]], a4: [[1, 1]],
  b1: [[0, 2], [1, 1], [3, 2]], b2: [[0, 2], [1, 2], [2, 1]],
  b3: [[0, 3], [1, 2], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3]],
  b4: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 2], [6, 3], [7, 3]],
}

function checkFigure(figure) {
  for (const [id, notes] of Object.entries(expected)) {
    assert.deepEqual(figure[id].notes.map(({ index, flags }) => [index, flags]), notes, id)
    assert.ok(figure[id].notes.every(({ stem }) => stem), id + ' missing stem')
    assert.equal(figure[id].rests, 0)
    assert.equal(figure[id].ties, 0)
  }
  for (const id of ['a2', 'a4']) assert.deepEqual(figure[id].held, [0])
  for (const id of ['a1', 'a2', 'a3', 'a4']) {
    assert.equal(figure[id].division, 'eighth')
    assert.equal(figure[id].notes[0].printedFlag, 0xE240)
    assert.deepEqual(figure[id].beamLevels, [])
  }
  assert.deepEqual(figure.b1.beamLevels, [1, 2, 2])
  assert.deepEqual(figure.b3.beamLevels, [1, 2, 3, 3])
  assert.equal(figure.c4.rests, 1)
}

async function saveChart(page, file) {
  await button(page, 'Editor menu').tap()
  const event = page.waitForEvent('download')
  await button(page, 'Export JSON').tap()
  await (await event).saveAs(file)
  await button(page, 'Editor menu').tap()
  return JSON.parse(await readFile(file, 'utf8'))
}

async function checkPdf(page, file) {
  await button(page, 'Editor menu').tap()
  await button(page, 'Export PDF').tap()
  const dialog = page.getByRole('dialog', { name: 'Export PDF' })
  await dialog.locator('.preview-page-badge').first().waitFor()
  await page.evaluate(() => { window.pageSvgs.length = 0 })
  const event = page.waitForEvent('download', { timeout: 30_000 })
  await button(dialog, 'Download PDF').tap()
  await (await event).saveAs(file)
  const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' })
  assert.match(info, /^Pages:\s+1$/m)
  const svgs = await page.evaluate(() => Promise.all(window.pageSvgs))
  assert.equal(svgs.length, 1)
  const exported = await page.evaluateHandle((xml) => {
    const parsed = new DOMParser().parseFromString(xml, 'image/svg+xml')
    const svg = document.body.appendChild(document.importNode(parsed.documentElement, true))
    svg.style.position = 'absolute'
    svg.style.visibility = 'hidden'
    return svg
  }, svgs[0])
  const figure = await exported.evaluate(readFigure)
  checkFigure(figure)
  await writeFile(file + '.svg', svgs[0])

  const data = execFileSync('pdftoppm', ['-singlefile', '-r', '216', file], { maxBuffer: 16_000_000 })
  const header = /^P6\n(\d+) (\d+)\n255\n/.exec(data.subarray(0, 40).toString('ascii'))
  assert.ok(header)
  const pixel = (x, y) => data[header[0].length + (Math.floor(y * 3) * +header[1] + Math.floor(x * 3)) * 3]
  const pixels = Object.fromEntries(Object.keys(expected).map((id) => {
    const { notes, heldX } = figure[id]
    const heads = notes.map(({ pixel: [x, y] }) => pixel(x, y))
    assert.ok(heads.every((v) => v < 140), id + ' noteheads must appear in the downloaded PDF: ' + heads)
    const holds = ['a2', 'a4'].includes(id) ? heldX.map((x) => pixel(x, notes[0].pixel[1])) : []
    assert.ok(holds.every((v) => v > 190), id + ' held cell contains an unexpected notehead: ' + holds)
    return [id, { heads, holds }]
  }))
  execFileSync('pdftoppm', ['-singlefile', '-r', '216', '-png', file, file.replace(/\.pdf$/, '')])
  return { figure, pixels }
}

async function baselineReplay(browser) {
  const context = await contextFor(browser, baseline, 390, 844)
  try {
    const page = await context.newPage()
    await page.goto(baseline)
    await scoreFor(page, { meta: { title: 'Autumn Leaves' } }).waitFor()
    await loadChart(page, chart)
    const score = scoreFor(page, chart)
    await select(score, 'c1', 1)
    await button(page, 'Rhythm').tap()
    await page.locator('.touch-ctrl-rhythm').waitFor()
    assert.equal(await rhythm(page).count(), 0)
    assert.equal((await score.evaluate(readFigure)).c1.notes.length, 2)
    await page.screenshot({ path: join(proof, 'dispatch-baseline.png') })
  } finally {
    await context.close()
  }
}

async function replay(browser, width, height) {
  const context = await contextFor(browser, candidate, width, height)
  try {
    const page = await context.newPage()
    await page.goto(candidate)
    await scoreFor(page, { meta: { title: 'Autumn Leaves' } }).waitFor()
    await loadChart(page, chart)
    const score = scoreFor(page, chart)
    await select(score, 'a1')
    await button(page, 'Rhythm').tap()
    const setGrid = async (id, label) => {
      await select(score, id)
      await button(grid(page), label).tap()
      assert.equal(await button(grid(page), label).getAttribute('aria-pressed'), 'true')
    }
    const write = async (id, index, label) => {
      await select(score, id, index)
      const control = button(rhythm(page), label)
      await control.tap()
      assert.equal(await control.getAttribute('aria-pressed'), 'true')
      assert.equal(await slot(score, id, index).getAttribute('data-slash-duration'), label.toLowerCase())
    }
    for (const id of ['a1', 'a2', 'a3', 'a4']) await setGrid(id, '8th')
    await write('a1', 1, 'Quarter')
    await button(rhythm(page), 'Quarter').tap()
    const tools = page.locator('.touch-ctrl-rhythm')
    await button(tools, 'Undo').tap()
    assert.equal(await slot(score, 'a2', 0).getAttribute('data-held'), null)
    assert.equal(await slot(score, 'a1', 1).getAttribute('data-slash-duration'), null)
    await button(tools, 'Redo').tap()
    assert.equal(await slot(score, 'a2', 0).getAttribute('data-held'), 'true')
    assert.equal(await slot(score, 'a1', 1).getAttribute('data-slash-duration'), 'quarter')
    await write('a3', 1, 'Quarter')
    await select(score, 'a2')
    assert.equal(await button(rhythm(page), 'Sixteenth').isDisabled(), true)
    assert.equal(await button(tools, 'Rest').isDisabled(), true)
    await select(score, 'a2', 1)
    await button(tools, '>').tap()
    assert.equal(await slot(score, 'a2', 0).getAttribute('data-held'), 'true')
    await select(score, 'a1', 1)
    await page.screenshot({ path: join(proof, `rhythm-panel-${width}.png`) })

    await setGrid('b1', '16th')
    await write('b1', 1, 'Eighth')
    await setGrid('b2', '16th')
    await write('b2', 2, 'Eighth')
    await setGrid('b3', '32nd')
    await write('b3', 1, 'Sixteenth')
    await setGrid('b4', '32nd')
    await write('b4', 4, 'Sixteenth')

    for (const id of ['c1', 'c3', 'd3', 'd4']) {
      await select(score, id, 1)
      assert.equal(await button(rhythm(page), 'Quarter').isDisabled(), true, id)
      if (id === 'd4') {
        assert.equal(await button(rhythm(page), 'Eighth').isDisabled(), true)
        assert.equal(await button(rhythm(page), 'Sixteenth').isEnabled(), true)
      }
    }
    await select(score, 'a3', 1)
    await button(rhythm(page), 'Grid').tap()
    assert.equal(await slot(score, 'a4', 0).getAttribute('data-held'), null)
    await button(tools, 'Undo').tap()
    assert.equal(await slot(score, 'a4', 0).getAttribute('data-held'), 'true')

    const original = await score.evaluate(readFigure)
    checkFigure(original)
    assert.equal(await score.locator('.beat-lyric-text').first().textContent(), 'Under the hold')
    assert.equal(await score.locator('.beat-dynamic-mark').first().textContent(), 'mf')
    const file = join(proof, `offbeat-${width}.json`)
    const saved = await saveChart(page, file)
    const [crossings, shorter, protectedBar, meter] = saved.sections[0].measures
    assert.deepEqual(crossings.beats.map(({ slots }) => slots.map(({ slash }) => slash.duration)), [
      [undefined, 'quarter'], [undefined, undefined], [undefined, 'quarter'], [undefined, undefined],
    ])
    assert.equal(crossings.beats[1].slots[0].slash.rest, false)
    assert.equal(crossings.beats[1].slots[1].slash.articulation, 'accent')
    assert.deepEqual(crossings.beats[0].slots[0].chord, { root: 'C', quality: 'min7' })
    assert.equal(shorter.beats[0].slots[1].slash.duration, 'eighth')
    assert.equal(shorter.beats[2].slots[1].slash.duration, 'sixteenth')
    assert.deepEqual(protectedBar.beats[1].slots[0].chord, { root: 'F', quality: 'dom7' })
    assert.equal(protectedBar.beats[3].slots[0].slash.rest, true)
    assert.ok([protectedBar, meter].every((bar) => bar.beats.every((beat) => beat.slots.every(({ slash }) => !slash.duration))))

    const reopened = await context.newPage()
    await reopened.goto(candidate)
    await scoreFor(reopened, { meta: { title: 'Autumn Leaves' } }).waitFor()
    await loadChart(reopened, file)
    const reopenedScore = scoreFor(reopened, saved)
    await reopenedScore.waitFor()
    const redraw = await reopenedScore.evaluate(readFigure)
    checkFigure(redraw)
    await reopened.screenshot({ path: join(proof, `reopened-${width}.png`) })
    const pdf = width === 390 ? await checkPdf(reopened, join(proof, 'offbeat-390.pdf')) : null
    if (width === 390) {
      const reader = await contextFor(browser, candidate, width, height, saved)
      try {
        const page = await reader.newPage()
        await page.goto(candidate + '/c/readonly')
        await select(scoreFor(page, saved), 'a1', 1)
        await button(page, 'Rhythm').tap()
        for (const label of ['Quarter', 'Eighth', 'Sixteenth', 'Grid']) {
          assert.equal(await button(rhythm(page), label).isDisabled(), true)
        }
        const readOnly = await saveChart(page, join(proof, 'read-only.json'))
        assert.deepEqual(readOnly.sections, saved.sections)
      } finally {
        await reader.close()
      }
    }
    return { viewport: [width, height], original, redraw, pdf }
  } finally {
    await context.close()
  }
}

async function reviewCases(browser) {
  const context = await contextFor(browser, candidate, 390, 844)
  try {
    const page = await context.newPage()
    await page.goto(candidate)
    await scoreFor(page, { meta: { title: 'Autumn Leaves' } }).waitFor()
    const fixture = structuredClone(chart)
    fixture.sections[0].measures[0].beats[0] = beat('a1', 'eighth', 2)
    fixture.sections[0].measures[0].beats[1] = beat('a2', 'eighthTriplet', 3)
    await loadChart(page, fixture)
    const score = scoreFor(page, fixture)
    await select(score, 'a2', 1)
    await button(page, 'Rhythm').tap()
    assert.ok(await button(rhythm(page), 'Eighth').isDisabled(), 'A plain duration must not hide a triplet')
    await select(score, 'a1', 1)
    assert.ok(await button(rhythm(page), 'Quarter').isDisabled(), 'A hold must not leave an unlabeled partial tuplet')
    const triplet = score.locator('[data-beat-id="a2"] .beamed-slash-triplet-number')
    assert.equal(await triplet.textContent(), '3')

    // Reset only the fixture's triplet grid so the straight offbeat hold fits.
    fixture.sections[0].measures[0].beats[1] = beat('a2', 'eighth', 2)
    await loadChart(page, fixture)
    await select(score, 'a1', 1)
    await button(page, 'Rhythm').tap()
    await button(rhythm(page), 'Quarter').tap()
    const toast = page.locator('.toast-message')
    await select(score, 'a2')
    for (const key of ['r', 'n', 't']) {
      await page.keyboard.press(key)
      await toast.filter({ hasText: 'This edit conflicts with a written note duration' }).waitFor()
      assert.equal(await slot(score, 'a2', 0).getAttribute('data-held'), 'true')
      assert.equal(await slot(score, 'a2', 0).locator('..').getAttribute('data-division'), 'eighth')
    }
    await saveChart(page, join(proof, 'review-feedback.json'))
  } finally {
    await context.close()
  }
}

await mkdir(proof, { recursive: true })
const browser = await chromium.launch()
try {
  await reviewCases(browser)
  console.log('Triplet engraving and blocked keyboard edits passed.')
  if (!process.argv.includes('--review-only')) {
    await baselineReplay(browser)
    const mobile = [await replay(browser, 390, 844), await replay(browser, 320, 568)]
    await writeFile(join(proof, 'evidence.json'), JSON.stringify({ chromium: browser.version(), baseline, mobile }, null, 2))
    console.log('Baseline reproduced. Touch editing and JSON reopen passed at 390×844 and 320×568. Read-only and PDF raster checks passed at 390×844.')
  }
} finally {
  await browser.close()
}
