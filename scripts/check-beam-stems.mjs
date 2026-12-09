// Serve each build with scripts/check-editor-browser.mjs --serve.
// Usage: CHORDEE_BROWSER_MODULES=... node scripts/check-beam-stems.mjs BASE_URL FIXED_URL PROOF_DIR
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const [baseUrl, fixedUrl, proof] = process.argv.slice(2)
assert.ok(baseUrl && fixedUrl && proof && process.env.CHORDEE_BROWSER_MODULES)
const require = createRequire(join(resolve(process.env.CHORDEE_BROWSER_MODULES), 'runner.cjs'))
const { chromium } = require('./playwright')

const cases = [
  { division: 'eighth', levels: 1, slots: 2, direction: 'up', cm: true },
  { division: 'sixteenth', levels: 2, slots: 4, direction: 'up', cm: true },
  { division: 'eighthTriplet', levels: 1, slots: 3, direction: 'down', rests: [0], label: '3' },
  { division: 'sixteenthTriplet', levels: 2, slots: 6, direction: 'up', rests: [1, 5], label: '6' },
  { division: 'thirtySecond', levels: 3, slots: 8, direction: 'down', rests: [0, 3, 7] },
  { division: 'sixteenth', levels: 0, slots: 4, direction: 'down', rests: [0, 1, 3] },
  { division: 'eighth', levels: 0, slots: 2, direction: 'up', rests: [0, 1] },
  { division: 'quarter', levels: 0, slots: 1, direction: 'up' },
]
const fixtureBeat = ({ division, slots, direction, cm, rests = [] }, i) => ({
  id: `beat-${i}`, division,
  slots: Array.from({ length: slots }, (_, j) => ({
    id: `slot-${i}-${j}`, chord: cm && j === 0 ? { root: 'C', quality: 'min7' } : null,
    slash: {
      stem: true, stemDirection: direction, rest: rests.includes(j), tied: false,
      articulation: ['none', 'accent', 'staccato', 'legato'][j % 4],
    },
  })),
})
const beats = cases.map(fixtureBeat)
const chart = {
  version: '1.0',
  meta: { id: '678b78c4-39e1-48c9-b96b-44b146359a60', title: 'Cm7 beam joints', key: 'C' },
  sections: [{ id: 'section-a', name: 'A', measures: [
    { id: 'bar-1', beats: beats.slice(0, 4) },
    { id: 'bar-2', beats: beats.slice(4) },
  ] }],
}
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6,
  `${message}: ${actual} != ${expected}`)

function readGroups(root) {
  return [...root.querySelectorAll('.beamed-slash-group')].map((group) => {
    const attrs = (node, names) => names.map((name) => Number(node.getAttribute(name)))
    const label = group.querySelector('.beamed-slash-triplet-number')
    const matrix = group.getCTM()
    return {
      id: group.closest('[data-beat-id]').dataset.beatId,
      direction: group.dataset.stemDirection, division: group.dataset.division, slots: +group.dataset.slotCount,
      transform: [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f],
      restGlyphs: [...group.querySelectorAll('.beamed-slash-rest')].map((rest) => [rest.textContent, ...attrs(rest, ['x', 'y'])]),
      label: label ? [label.textContent, ...attrs(label, ['x', 'y'])] : null,
      notes: [...group.querySelectorAll('.beamed-slash-note')].map((note) => {
        const head = note.querySelector('.beamed-slash-notehead')
        const stem = note.querySelector('.beamed-slash-stem')
        return {
          slot: +note.dataset.slotIndex,
          head: attrs(head, ['x1', 'x2', 'y1', 'y2', 'stroke-width']),
          stem: attrs(stem, ['x1', 'y1', 'y2', 'stroke-width']),
          cap: getComputedStyle(stem).strokeLinecap,
          articulation: note.querySelector('.beamed-slash-articulation')?.outerHTML ?? null,
        }
      }),
      beams: [...group.querySelectorAll('.beamed-slash-beam')].map((beam) =>
        beam.getAttribute('points').split(' ').map((pt) => pt.split(',').map(Number))),
    }
  })
}

function checkGroups(groups, baseline) {
  assert.equal(groups.length, cases.length - 1)
  for (const { id, direction, division, slots, restGlyphs, label, notes, beams } of groups) {
    const index = Number(id.split('-').at(-1))
    const expected = cases[index]
    assert.deepEqual([direction, division, slots, label?.[0]],
      [expected.direction, expected.division, expected.slots, expected.label])
    const rests = expected.rests ?? []
    assert.equal(restGlyphs.length, rests.length)
    assert.deepEqual(notes.map(({ slot }) => slot), [...Array(slots).keys()].filter((slot) => !rests.includes(slot)))
    assert.equal(beams.length, expected.levels, id)
    if (!beams.length) continue

    const [firstX, , , width] = notes[0].stem
    const [lastX] = notes.at(-1).stem
    const innerY = beams[0][0][1]
    const farY = beams.at(-1)[2][1]
    const halfStroke = baseline ? 0 : width / 2
    for (const [[left], [right], [outerRight], [outerLeft]] of beams) {
      for (const x of [left, outerLeft]) close(x, firstX - halfStroke, id + ' left edge')
      for (const x of [right, outerRight]) close(x, lastX + halfStroke, id + ' right edge')
    }
    for (const { stem: [, , endY], cap } of notes) {
      assert.equal(cap, 'butt')
      close(endY, baseline ? innerY : farY, id + ' stem end')
      assert.notEqual(innerY, farY, id)
    }
  }
}

// Keep every unchanged coordinate, weight and glyph in the baseline comparison.
function unchanged(groups) {
  return groups.map(({ notes, beams, ...group }) => ({
    ...group,
    notes: notes.map(({ stem: [x, y1, , width], ...note }) => ({ ...note, stem: [x, y1, width] })),
    beams: beams.map((points) => points.map(([, y]) => y)),
    ...(beams.length === 0 && { unjoinedStem: notes.map(({ stem }) => stem[2]) }),
  }))
}

function checkPdfPixels(file, groups, baseline) {
  // The page image is embedded at 3 pixels per PDF point. Read the same scale
  // with Poppler, then use the actual export SVG transforms to find each joint.
  const ppm = execFileSync('pdftoppm', ['-singlefile', '-r', '216', file], { maxBuffer: 16_000_000 })
  const header = /^P6\n(\d+) (\d+)\n255\n/.exec(ppm.subarray(0, 40).toString('ascii'))
  assert.ok(header, 'Expected RGB page raster')
  const width = Number(header[1])
  const sample = (group, x, y) => {
    const [a, b, c, d, e, f] = group.transform
    const px = Math.floor(3 * (a * x + c * y + e))
    const py = Math.floor(3 * (b * x + d * y + f))
    return ppm[header[0].length + (py * width + px) * 3]
  }
  return groups.filter(({ beams }) => beams.length).map((group) => {
    const { id, beams, notes } = group
    const outsideGap = group.direction === 'up' ? -1.5 : 1.5
    const [, , farRight, farLeft] = beams.at(-1)
    const outerY = farRight[1]
    const gaps = beams.slice(1).map((beam, i) => (beams[i][2][1] + beam[0][1]) / 2)
    const joins = notes.map(({ stem: [x] }) => ({
      gap: gaps.map((y) => sample(group, x, y)),
      outside: sample(group, x, outerY + outsideGap),
    }))
    const stripeY = (beams.at(-1)[0][1] + outerY) / 2
    const stripe = sample(group, (farRight[0] + farLeft[0]) / 2, stripeY)
    assert.ok(stripe < 96, id + ' outer beam must appear in the PDF')
    for (const { gap, outside } of joins) {
      assert.ok(outside > 200, id + ' PDF stem must not protrude beyond the outer edge')
      assert.ok(gap.every((value) => baseline ? value > 200 : value < 128),
        `${id} ${baseline ? 'floating' : 'connected'} PDF beam at stem: ${gap}`)
    }
    return { id, stripe, joins }
  })
}

async function replay(browser, origin, baseline) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    serviceWorkers: 'block',
  })
  context.setDefaultTimeout(8_000)
  await context.route('**/*', (route) => new URL(route.request().url()).origin === origin
    ? route.continue() : route.abort())
  await context.addInitScript(() => {
    window.pageSvgs = []
    const createObjectURL = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type === 'image/svg+xml;charset=utf-8') window.pageSvgs.push(blob.text())
      return createObjectURL(blob)
    }
  })
  const tag = baseline ? 'base' : 'fixed'
  try {
    const page = await context.newPage()
    const button = (name, scope = page) => scope.getByRole('button', { name, exact: true })
    const menu = button('Editor menu')
    await page.goto(origin)
    await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
    await menu.tap()
    const chooser = page.waitForEvent('filechooser')
    await button('Import').tap()
    await (await chooser).setFiles({ name: 'beams.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(chart)) })
    const score = page.getByRole('img', { name: 'Chord chart: Cm7 beam joints' })
    await score.waitFor()
    await menu.tap()
    await page.evaluate(() => document.fonts.ready.then(() => true))
    assert.deepEqual(await score.locator('.chord-symbol').allTextContents(), ['Cm7', 'Cm7'])
    assert.deepEqual(await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio]), [390, 844, 2])
    const editor = await score.evaluate(readGroups)
    const figure = score.locator('[data-beat-id="beat-1"] .beamed-slash-group')
    const scale = () => figure.evaluate((group) => group.getScreenCTM().d)
    const defaultScale = await scale()
    checkGroups(editor, baseline)
    await page.screenshot({ path: join(proof, `${tag}-390-100.png`) })

    await menu.tap()
    for (let i = 0; i < 10; i++) await button('Zoom In').tap()
    assert.equal(await page.locator('.mobile-zoom .zoom-level').textContent(), '200%')
    await menu.tap()
    const zoomed = await score.evaluate(readGroups)
    close(await scale(), defaultScale * 2, 'Editor magnification')
    checkGroups(zoomed, baseline)
    await page.screenshot({ path: join(proof, `${tag}-390-200.png`) })

    await menu.tap()
    for (let i = 0; i < 10; i++) await button('Zoom Out').tap()
    await button('Slashes').tap()
    assert.equal(await score.locator('.beamed-slash-group').count(), 0)
    assert.deepEqual(await score.locator('.chord-symbol').allTextContents(), ['Cm7', 'Cm7'])
    await button('Slashes').tap()
    assert.deepEqual(await score.evaluate(readGroups), editor)
    const [json] = await Promise.all([page.waitForEvent('download'), button('Export JSON').tap()])
    const exported = JSON.parse(await readFile(await json.path(), 'utf8'))
    assert.deepEqual(exported.sections[0].measures.flatMap((bar) => bar.beats.map((beat) => ({
      ...beat, slots: beat.slots.map(({ noChord, nashvilleChord, ...slot }) => slot),
    }))), beats)

    await button('Export PDF').tap()
    const dialog = page.getByRole('dialog', { name: 'Export PDF' })
    await dialog.locator('.preview-page-badge').first().waitFor()
    await page.evaluate(() => { window.pageSvgs.length = 0 })
    const [pdf] = await Promise.all([
      page.waitForEvent('download', { timeout: 30_000 }),
      button('Download PDF', dialog).tap(),
    ])
    const file = join(proof, `${tag}.pdf`)
    await pdf.saveAs(file)
    assert.equal(await pdf.failure(), null)
    const info = execFileSync('pdfinfo', [file], { encoding: 'utf8' })
    assert.match(info, /^Pages:\s+1$/m)
    const [pageSvg, ...extraPages] = await page.evaluate(() => Promise.all(window.pageSvgs))
    assert.equal(extraPages.length, 0)
    const exportedSvg = await page.evaluateHandle((xml) => {
      const parsed = new DOMParser().parseFromString(xml, 'image/svg+xml')
      const svg = document.body.appendChild(document.importNode(parsed.documentElement, true))
      svg.style.position = 'absolute'
      svg.style.visibility = 'hidden'
      return svg
    }, pageSvg)
    const pdfGroups = await exportedSvg.evaluate(readGroups)
    checkGroups(pdfGroups, baseline)
    const raster = checkPdfPixels(file, pdfGroups, baseline)
    execFileSync('pdftoppm', ['-singlefile', '-r', '216', '-png', file, join(proof, tag)])
    return { editor, zoomed, pdfGroups, raster }
  } finally {
    await context.close()
  }
}

await mkdir(proof, { recursive: true })
await writeFile(join(proof, 'beams.json'), JSON.stringify(chart, null, 2))
const browser = await chromium.launch()
try {
  const base = await replay(browser, new URL(baseUrl).origin, true)
  const fixed = await replay(browser, new URL(fixedUrl).origin, false)
  for (const stage of ['editor', 'zoomed', 'pdfGroups']) {
    assert.deepEqual(unchanged(fixed[stage]), unchanged(base[stage]), stage + ' changed outside the joins')
  }
  await writeFile(join(proof, 'evidence.json'), JSON.stringify({ chromium: browser.version(), base, fixed }, null, 2))
  console.log('Pinned base gaps reproduced and fixed joins verified in 390px editor (100%/200%) and downloaded PDF.')
} finally {
  await browser.close()
}
