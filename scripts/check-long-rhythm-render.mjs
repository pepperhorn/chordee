// Run against a built editor served by check-editor-browser.mjs --serve.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const origin = new URL(process.env.CHORDEE_BROWSER_ORIGIN ?? 'http://localhost:5460').origin
assert.match(origin, /^http:\/\/localhost:\d+$/, 'Use a dedicated local build')
const proof = resolve(process.env.CHORDEE_BROWSER_PROOF ?? '/tmp/chordee-long-rhythm')
const require = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), 'runner.cjs'))
assert.equal(require('./playwright/package.json').version, '1.64.1')
const { chromium } = require('./playwright')
const broken = process.argv.includes('--expect-broken')
const viewport = { narrow: { width: 390, height: 844 }, wide: { width: 1280, height: 900 } }
const title = 'Synthetic long rhythm'
const sourceSlot = 'one-1-0'
const targetSlot = 'two-1-0'
const restQuarter = '\uE4E5'
const restHalf = '\uE4E4'
const wholeHead = '\uE102'
const halfHead = '\uE103'
const quarter = 'quarter'

function beat(bar, n, division = quarter, ...marks) {
  return {
    id: `${bar}-${n}`, division,
    slots: (marks.length ? marks : [{}]).map(({ chord = null, ...slash }, i) => ({
      id: `${bar}-${n}-${i}`, chord, nashvilleChord: null, noChord: false,
      slash: { rest: false, tied: false, articulation: 'none', stem: false, stemDirection: 'up', ...slash },
    })),
  }
}

function bar(id, beats, barlineEnd = 'single') {
  return { id, beats, barlineEnd, barlineStart: 'single', repeatStart: false, repeatEnd: false, repeatCount: 2, wholeRest: false }
}

const fixture = {
  version: '1.0',
  meta: { id: 'e0f5998b-3095-47c6-b337-2b900ee2872d', title, showTempo: false },
  sections: [{
    id: 'ending', name: 'Ending', timeSignature: { beats: 4, beatUnit: 4 }, showTimeSignature: 'auto',
    measures: [
      bar('one', [beat('one', 1, 'whole', { chord: { root: 'G', quality: '6' }, tied: true }),
        beat('one', 2), beat('one', 3), beat('one', 4)]),
      bar('two', [beat('two', 1), beat('two', 2, quarter, { rest: true }),
        beat('two', 3, 'half', { rest: true }), beat('two', 4, quarter, { rest: true })], 'final'),
    ],
  }],
}
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const slot = (scope, id) => scope.locator(`[data-slot-id="${id}"]`)

await mkdir(proof, { recursive: true })
await writeFile(join(proof, 'fixture.json'), JSON.stringify(fixture, null, 2))
const browser = await chromium.launch()
const evidence = { origin, chromium: browser.version(), editors: {}, pdfs: {}, failures: [] }

async function newPage(size, shared = false) {
  const context = await browser.newContext({
    viewport: size, deviceScaleFactor: size.width === 390 ? 2 : 1,
    hasTouch: size.width === 390, bypassCSP: true, serviceWorkers: 'block',
  })
  context.setDefaultTimeout(8000)
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (shared && url.origin === 'https://apps.pepperhorn.com' && url.pathname === '/items/shortcoder') {
      const headers = {
        'access-control-allow-origin': origin,
        'access-control-allow-methods': 'GET, OPTIONS',
        'access-control-allow-headers': 'content-type',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      if (route.request().method() === 'GET') return route.fulfill({
        headers, json: { data: [{ id: 'fixture', code: 'readonly', visibility_at_create: 'public', anonymous_payload: fixture }] },
      })
    }
    return route.abort()
  })
  await context.addInitScript(() => {
    window.rhythmExportSvgs = []
    const createObjectURL = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type === 'image/svg+xml;charset=utf-8') window.rhythmExportSvgs.push(blob.text())
      return createObjectURL(blob)
    }
  })
  const page = await context.newPage()
  await page.goto(origin + (shared ? '/c/readonly' : '/'))
  await page.locator('#chart-area').waitFor()
  return page
}

async function importChart(page, chart, { mobile = false, file } = {}) {
  const menu = button(page, 'Editor menu')
  if (mobile) await menu.click()
  const chooser = page.waitForEvent('filechooser')
  await button(page, 'Import').click()
  await (await chooser).setFiles(file ?? {
    name: 'rhythm.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chart)),
  })
  const score = page.getByRole('img', { name: `Chord chart: ${chart.meta.title}`, exact: true })
  await score.waitFor()
  if (mobile) await menu.click()
  await page.evaluate(() => document.fonts.ready.then(() => true))
  return score
}

// Use the rendered glyphs and SVG path endpoints, not just rhythm metadata.
function inspect(root) {
  const q = (selector) => [...root.querySelectorAll(selector)]
  const coords = (el, p) => new DOMPoint(p.x, p.y).matrixTransform(el.getCTM())
  const center = (el) => {
    const b = el.getBBox()
    const { x, y } = coords(el, { x: b.x + b.width / 2, y: b.y + b.height / 2 })
    return [x, y]
  }
  const line = (el) => el.closest('.chart-line')?.dataset.lineIndex
  const slots = q('[data-slot-id]').map((el) => ({
    id: el.dataset.slotId, held: el.hasAttribute('data-held'), line: line(el),
    heads: [...el.querySelectorAll('.slash-notehead')].map((head) => ({
      glyph: head.textContent, tag: head.localName, center: center(head),
    })),
    rests: [...el.querySelectorAll('.slot-rest-symbol')].map((rest) => rest.textContent),
    stems: el.querySelectorAll('.slash-stem').length,
  }))
  const bars = q('[data-measure-id]').map((el) => {
    const barlines = [...el.querySelectorAll('.barline')].map((barline) => {
      const glyph = barline.querySelector('.barline-glyph')
      const { x, y } = coords(glyph, { x: Number(glyph.getAttribute('x')), y: 0 })
      return { x, y }
    })
    return { id: el.dataset.measureId, line: line(el), barlines }
  })
  const ties = q('.slash-tie-arc').map((el) => {
    const a = coords(el, el.getPointAtLength(0))
    const b = coords(el, el.getPointAtLength(el.getTotalLength()))
    return { line: line(el), kind: el.dataset.tieSegment, from: [a.x, a.y], to: [b.x, b.y], d: el.getAttribute('d') }
  })
  return {
    slots, bars, ties, chords: q('.chord-symbol').map((el) => el.textContent.trim()),
    final: q('.barline--final').length, beams: q('.beamed-slash-beam').length,
    flags: q('.slash-flag').map((el) => el.textContent.trim()),
    beamed: q('.beamed-slash-group').map((group) => [...group.querySelectorAll('.beamed-slash-note')].map((note) => note.dataset.slotIndex)),
  }
}

function check(label, assertion) {
  try {
    assertion()
  } catch (error) {
    evidence.failures.push({ label, message: error.message })
  }
}

function verifyEnding(report, label, wrapped) {
  const [one, two] = report.bars
  const [source, ...remaining] = report.slots
  const target = remaining[3]
  const [quarterSlot, halfSlot, coveredRest] = remaining.slice(4)
  assert.equal(source.id, sourceSlot)
  assert.equal(target.id, targetSlot)
  assert.equal(one.line !== two.line, wrapped, `${label}: system break`)
  assert.deepEqual(report.chords, ['G6'], `${label}: one written chord`)
  assert.equal(report.final, 1)
  assert.equal(target.heads.length, 1)
  check(`${label}: whole and coverage`, () => {
    assert.deepEqual(report.slots.slice(0, 4).map((s) => s.heads.map((h) => h.glyph)), [[wholeHead], [], [], []])
    assert.equal(source.stems, 0)
    assert.ok(report.slots.slice(1, 4).every((s) => s.held))
    assert.equal(target.heads[0].tag, 'line')
    assert.equal(target.stems, 1)
  })
  check(`${label}: rest glyphs`, () => {
    assert.deepEqual([quarterSlot.rests, halfSlot.rests, coveredRest.rests], [[restQuarter], [restHalf], []])
    assert.ok(coveredRest.held)
  })
  check(`${label}: tie endpoints`, () => {
    const [a, b] = report.ties
    assert.deepEqual(report.ties.map((tie) => tie.kind), wrapped ? ['out', 'in'] : ['connected'])
    assert.equal(a.line, source.line)
    assert.equal((b ?? a).line, target.line)
    const given = source.heads[0].center[0]
    const received = target.heads[0].center[0]
    // Relative to actual note centres, both ends sit on the inside.
    assert.ok(a.from[0] > given && a.from[0] < given + 24)
    assert.ok((b ?? a).to[0] < received && (b ?? a).to[0] > received - 16)
    if (wrapped) {
      const left = two.barlines[0].x
      const right = one.barlines.at(-1).x
      assert.ok(a.to[0] <= right && a.to[0] > right - 8)
      assert.ok(b.from[0] >= left && b.from[0] < left + 8)
    }
  })
}

async function exportPdf(page, label, bpl) {
  if (label === 'narrow') await button(page, 'Editor menu').click()
  await button(page, 'Export PDF').click()
  const dialog = page.getByRole('dialog', { name: 'Export PDF' })
  const choice = button(dialog, String(bpl))
  await choice.click()
  const preview = dialog.locator('.preview-page svg')
  await preview.locator(`[data-slot-id="${targetSlot}"]`).waitFor()
  await page.waitForFunction(({ bpl }) => {
    const bars = [...document.querySelectorAll('.preview-page [data-measure-id]')]
    return bars.length === 2 && (bars[0].closest('.chart-line') === bars[1].closest('.chart-line')) === (bpl === 2)
  }, { bpl })
  const fit = await dialog.locator('.preview-toolbar span').textContent()
  const previewReport = await preview.evaluate(inspect)
  verifyEnding(previewReport, `PDF ${label}`, bpl === 1)
  await page.screenshot({ path: join(proof, `preview-${label}.png`) })
  const event = page.waitForEvent('download', { timeout: 30_000 })
  await button(dialog, 'Download PDF').click()
  const download = await event
  assert.equal(download.suggestedFilename(), `${title}.pdf`)
  const file = join(proof, `download-${label}.pdf`)
  await download.saveAs(file)
  assert.equal(await download.failure(), null)
  assert.match((await readFile(file)).subarray(0, 8).toString(), /^%PDF-1\./)
  const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' })
  assert.match(info, /^Pages:\s+1$/m)
  execFileSync('pdftoppm', ['-r', '144', '-png', '-singlefile', file, join(proof, `raster-${label}`)])
  const [serialized] = await page.evaluate(() => Promise.all(window.rhythmExportSvgs.splice(0)))
  assert.ok(serialized, 'Expected the raster input from the actual Download PDF handler')
  const signature = (row) => ({
    slots: row.slots.map(({ id, heads, rests }) => [id, heads.map(({ glyph }) => glyph), rests]),
    ties: row.ties.map(({ line, kind, d }) => [line, kind, d]),
    chords: row.chords, final: row.final,
  })
  await page.evaluate((serialized) => {
    const sandbox = document.createElement('div')
    sandbox.style.cssText = 'position:absolute;left:-9999px;top:0;pointer-events:none'
    sandbox.id = 'download-artwork'
    sandbox.append(document.importNode(new DOMParser().parseFromString(serialized, 'image/svg+xml').documentElement, true))
    document.body.append(sandbox)
  }, serialized)
  const downloadReport = await page.locator('#download-artwork svg').evaluate(inspect)
  await page.locator('#download-artwork').evaluate((el) => el.remove())
  assert.deepEqual(signature(downloadReport), signature(previewReport))
  return { barsPerLine: bpl, fit, file, artwork: previewReport }
}

try {
  for (const [label, size] of Object.entries(viewport)) {
    const page = await newPage(size)
    const mobile = label === 'narrow'
    const score = await importChart(page, fixture, { mobile })
    if (mobile) {
      await button(page, 'Editor menu').click()
      await button(page, 'Bars per line: 1').click()
    }
    const report = await score.evaluate(inspect)
    verifyEnding(report, `editor ${label}`, mobile)
    evidence.editors[label] = report
    await page.screenshot({ path: join(proof, `editor-${label}.png`) })
    if (!mobile && !broken) {
      await slot(score, 'one-2-0').locator('.slot-hit-area').click()
      assert.match(await slot(score, 'one-2-0').getAttribute('class'), /slot-group--selected/)
      await score.focus()
      await page.keyboard.press('ArrowRight')
      assert.match(await slot(score, 'one-3-0').getAttribute('class'), /slot-group--selected/)
      await page.keyboard.press('Escape')
      const event = page.waitForEvent('download')
      await button(page, 'Export JSON').click()
      const file = join(proof, 'round-trip.json')
      await (await event).saveAs(file)
      const exported = JSON.parse(await readFile(file, 'utf8'))
      assert.deepEqual(exported.sections, fixture.sections)
      const reopened = await newPage(size)
      const reopenedScore = await importChart(reopened, exported, { file })
      verifyEnding(await reopenedScore.evaluate(inspect), 'JSON reopened', false)
      await reopened.context().close()
      evidence.roundTrip = { file, pointer: 'one-2-0', arrowRight: 'one-3-0' }
    }
    evidence.pdfs[label] = await exportPdf(page, label, mobile ? 1 : 2)
    await page.context().close()
  }

  if (!broken) {
    const readOnly = await newPage(viewport.wide, true)
    const score = readOnly.getByRole('img', { name: `Chord chart: ${title}`, exact: true })
    await score.waitFor()
    evidence.readOnly = await score.evaluate(inspect)
    assert.equal(await readOnly.getByRole('button', { name: /Add bar to section|Remove last bar/ }).count(), 0)
    verifyEnding(evidence.readOnly, 'read-only', false)
    await readOnly.context().close()

    const page = await newPage(viewport.wide)
    const additional = async (label, change, verify) => {
      const chart = structuredClone(fixture)
      chart.meta.title = label
      change(chart.sections[0].measures)
      const report = await (await importChart(page, chart)).evaluate(inspect)
      verify(report)
      evidence[label] = report
    }
    await additional('Conflict', ([one]) => {
      one.beats[1].slots[0].chord = { root: 'C', quality: 'maj7' }
      one.beats[2].slots[0].slash.rest = true
      one.beats[3].slots[0].slash.duration = quarter
    }, (r) => {
      assert.deepEqual(r.slots.slice(0, 4).map((s) => [s.heads.length, s.rests, s.held]),
        [[1, [], false], [1, [], false], [0, [restQuarter], false], [1, [], false]])
      assert.deepEqual(r.chords, ['G6', 'Cmaj7'])
    })
    await additional('Half note and offbeat', ([one]) => {
      one.beats = [beat('one', 1, 'half'), beat('one', 2),
        beat('one', 3, 'eighth', {}, { chord: { root: 'C', quality: 'maj7' }, duration: quarter }),
        beat('one', 4, 'eighth', {}, {})]
    }, (r) => {
      assert.equal(r.slots[0].heads[0].glyph, halfHead)
      assert.equal(r.slots[0].stems, 1)
      assert.ok(r.slots[1].held && r.slots[4].held)
      assert.deepEqual(r.beamed, [['0'], ['1']])
      assert.deepEqual(r.flags, ['\uE240', '\uE240'])
      assert.equal(r.slots[3].heads.length, 1)
      assert.equal(r.slots[3].stems, 1)
    })
    await additional('Short beam', ([one]) => {
      one.beats[0] = beat('one', 1, 'eighth', {}, {})
    }, (r) => {
      assert.deepEqual(r.beamed, [['0', '1']])
      assert.equal(r.beams, 1)
      assert.deepEqual(r.flags, [])
    })
    await additional('Receiver rest', ([, two]) => {
      two.beats[0].slots[0].slash.rest = true
    }, (r) => assert.deepEqual(r.ties, []))
    await additional('Missing receiver', (measures) => measures.pop(), (r) => assert.deepEqual(r.ties, []))
    await page.context().close()
  }

  const expected = ['editor narrow', 'PDF narrow', 'editor wide', 'PDF wide']
    .flatMap((label) => ['whole and coverage', 'rest glyphs', 'tie endpoints'].map((check) => `${label}: ${check}`))
  assert.deepEqual(evidence.failures.map(({ label }) => label), broken ? expected : [])
  if (broken) {
    for (const report of [...Object.values(evidence.editors), ...Object.values(evidence.pdfs).map((run) => run.artwork)]) {
      assert.deepEqual(report.slots.slice(0, 4).map((s) => s.heads.length), [1, 1, 1, 1])
      assert.deepEqual(report.slots.flatMap((s) => s.rests), Array(3).fill('𝄾'))
      assert.deepEqual(report.ties.map(({ d }) => d), ['M10,6 Q20,14 30,6'])
    }
  }
  console.log(`${broken ? 'Reproduced all 12 broken assertions' : 'All long rhythm checks passed'} — ${proof}`)
} finally {
  await writeFile(join(proof, 'evidence.json'), JSON.stringify(evidence, null, 2))
  await browser.close()
}
