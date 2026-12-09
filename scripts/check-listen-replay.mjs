// With the 0018 dev preview running on port 5380:
// CHORDEE_BROWSER_MODULES=/path/to/runner/node_modules node scripts/check-listen-replay.mjs [--baseline]
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(resolve(process.env.CHORDEE_BROWSER_MODULES, 'runner.cjs'))
assert.equal(require('./playwright/package.json').version, '1.64.1')
const { chromium } = require('./playwright')
const origin = `http://localhost:${process.env.CHORDEE_LISTEN_PORT ?? 5380}`
const baseline = process.argv.includes('--baseline')
const browser = await chromium.launch()
const c9 = [60, 64, 67, 70, 74]
const altered = [[...c9, 76], [...c9, 78], c9]
const finalChord = [...c9, 82]

async function phone({ cold = false, suspended = false } = {}) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    serviceWorkers: 'block',
  })
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.endsWith('/smplr.js')) return route.continue()
    return route.fulfill({ contentType: 'application/javascript', body: `
      export class Soundfont {
        constructor(context, { instrument }) {
          this.instrument = instrument
          this.load = window.audioProof.load.then(() => this)
        }
        start({ note }) { window.audioProof.notes.push([this.instrument, note]) }
        stop() {}
      }
    ` })
  })
  await context.addInitScript(({ cold, suspended }) => {
    const proof = window.audioProof = { notes: [] }
    proof.load = new Promise((resolve) => { proof.releaseLoad = resolve })
    if (!cold) proof.releaseLoad()
    proof.resume = new Promise((resolve) => { proof.releaseResume = resolve })
    window.AudioContext = class {
      state = suspended ? 'suspended' : 'running'
      currentTime = 0
      async resume() { await proof.resume; this.state = 'running' }
    }
  }, { cold, suspended })
  context.setDefaultTimeout(8000)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin)
  await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
  await page.evaluate(async () => {
    const { useChartStore } = await import('/src/lib/store.ts')
    window.chartProof = useChartStore
  })
  const fixture = async ({ name, display, chord, nashvilleChord, readOnly }) => {
    await page.evaluate(({ name, display, chord, nashvilleChord, readOnly }) => {
      const state = window.chartProof.getState()
      const current = structuredClone(state.chart)
      Object.assign(current.meta, { title: name, notationDisplay: display, key: 'F' })
      Object.assign(current.sections[0].measures[0].beats[0].slots[0], { chord, nashvilleChord })
      if (readOnly) state.openSharedDocument(current, { readOnly: true, canFork: false, activeShare: null })
      else state.openLocalDocument(current)
    }, { name, display, chord, nashvilleChord, readOnly })
    await page.getByRole('img', { name: `Chord chart: ${name}` }).waitFor()
  }
  const tapSlot = () => page.locator('.slot-hit-area').first().tap({ force: true })
  const drawer = page.locator('.mobile-keyboard details').filter({ hasText: 'Extensions & bass' })
  const advanced = (name) => drawer.getByRole('button', { name, exact: true })
  const notes = () => page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return window.audioProof.notes.splice(0)
  })
  const menu = page.getByRole('button', { name: 'Editor menu', exact: true })
  const menuButton = (name) => page.getByRole('button', { name, exact: true })
  const selectMenuOption = async (name) => {
    await menu.tap()
    await menuButton(name).tap()
    await menu.tap()
  }
  return { context, page, errors, fixture, tapSlot, drawer, advanced, notes, selectMenuOption }
}

const ordinary = { name: 'Ordinary', display: 'chords', chord: { root: 'C', quality: '9', bass: 'G' }, nashvilleChord: null }
const nashville = { name: 'Nashville only', display: 'nashville', chord: null, nashvilleChord: { degree: '5', quality: '9' } }
const dual = { ...nashville, name: 'Dual Nashville', chord: { root: 'D', quality: 'min7', bass: 'A' } }
const dualBoth = { ...ordinary, name: 'Dual Both', display: 'both', nashvilleChord: { degree: '6', quality: 'min7' } }
const bassOnly = { ...ordinary, name: 'Bass-only symbol', chord: { ...ordinary.chord, bassOnly: true } }

const expected = (notes, bass) => [
  ['acoustic_bass', bass], ...notes.map((note) => ['acoustic_grand_piano', note]),
]

async function editSeries(phone, fixture) {
  const { page, tapSlot, drawer, advanced, notes } = phone
  await phone.fixture(fixture)
  await tapSlot()
  const results = { selection: await notes(), edits: [] }
  const slot = page.locator('.slot-group--selected')
  const id = await slot.getAttribute('data-slot-id')
  if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
  const label = slot.locator(fixture.display === 'nashville' ? '.nashville-number' : '.chord-symbol').first()
  for (const [key, extension] of [['♭11', 'b11'], ['♯11', '#11'], ['♯11', '']]) {
    await advanced(key).tap()
    assert.equal((await label.textContent()).trim(), fixture.display === 'nashville' ? `59${extension}` : `C9${extension}/G`)
    assert.equal(await slot.getAttribute('data-slot-id'), id)
    results.edits.push(await notes())
  }
  return results
}

async function repaint(phone, action) {
  const { page, tapSlot, notes } = phone
  await phone.fixture({ ...ordinary, name: `Repaint after ${action}`, chord: { root: 'C', quality: '9' } })
  await tapSlot()
  assert.deepEqual(await notes(), expected(c9, 36))
  const dock = page.locator('.mobile-keyboard')
  const selected = page.locator('.slot-group--selected')
  const id = await selected.getAttribute('data-slot-id')
  const field = dock.getByRole('textbox', { name: 'Type chord' })
  const actions = dock.locator('details').filter({ hasText: 'Chord actions' })
  if (!(await actions.evaluate((details) => details.open))) await actions.locator('summary').tap()
  await actions.getByRole('button', { name: action, exact: true }).tap()
  assert.equal(await field.inputValue(), '')
  if (action === 'N.C.') assert.equal(await field.getAttribute('placeholder'), 'N.C.')
  const empty = await notes()
  const roots = dock.getByRole('group', { name: 'Roots and accidentals' })
  await roots.getByRole('button', { name: 'C', exact: true }).tap()
  assert.equal(await roots.getByRole('status').textContent(), 'C → quality')
  assert.equal(await field.inputValue(), '')
  if (action === 'N.C.') assert.equal(await field.getAttribute('placeholder'), 'N.C.')
  const draft = await notes()
  await dock.getByRole('group', { name: 'Chord builder' }).getByRole('button', { name: '9', exact: true }).tap()
  assert.equal(await field.inputValue(), 'C9')
  assert.equal(await selected.getAttribute('data-slot-id'), id)
  const committed = await notes()
  console.log(JSON.stringify({ case: `Repaint after ${action}`, empty, draft, committed }))
  assert.deepEqual([empty, draft, committed], [[], [], baseline ? [] : expected(c9, 36)])
}

async function checkControls(phone) {
  const { page, fixture, tapSlot, notes, drawer, advanced, selectMenuOption } = phone
  await fixture({ ...ordinary, name: 'Playback controls' })
  await tapSlot()
  assert.deepEqual(await notes(), expected(c9, 43))
  await tapSlot()
  assert.deepEqual(await notes(), expected([52, 55, 58, 60, 74], 43))

  const unchanged = page.locator('.mobile-keyboard').getByRole('button', { name: 'C', exact: true })
  await unchanged.tap()
  if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
  assert.ok(await advanced('add9').isDisabled())
  await advanced('add9').tap({ force: true })
  await page.evaluate(() => {
    const state = window.chartProof.getState()
    state.updateMeta({ composer: 'Unrelated change' })
    const { sectionId, measureId, beatId, slotId } = state.ui.selection
    const chord = state.chart.sections[0].measures[0].beats[0].slots[0].chord
    state.setSlotChord(sectionId, measureId, beatId, slotId, { ...chord, extensions: [] })
  })
  const dock = page.locator('.mobile-keyboard')
  const field = dock.getByRole('textbox', { name: 'Type chord' })
  await field.fill('not a chord')
  await dock.getByRole('button', { name: /^(?:Next|Next beat)$/ }).tap()
  await dock.getByRole('alert').waitFor()
  assert.deepEqual(await notes(), [])

  await selectMenuOption('Listen ON')
  await advanced('♯11').tap()
  assert.deepEqual(await notes(), [])
  await selectMenuOption('Listen OFF')
  await selectMenuOption('Guitar')
  await selectMenuOption('Bass')
  assert.deepEqual(await notes(), [])
  await advanced('♯11').tap()
  assert.deepEqual(await notes(), [55, ...c9].map((note) => ['electric_guitar_jazz', note]))
  await selectMenuOption('Piano')
  await selectMenuOption('Bass')

  await fixture(dualBoth)
  await tapSlot()
  assert.deepEqual(await notes(), expected(c9, 43))
  await page.evaluate(() => window.chartProof.getState().updateMeta({ notationDisplay: 'nashville' }))
  assert.deepEqual(await notes(), [])
  await tapSlot()
  assert.deepEqual(await notes(), expected([62, 65, 69, 60], 38))

  await fixture({ ...ordinary, name: 'Read-only playback', readOnly: true })
  await tapSlot()
  assert.deepEqual(await notes(), expected(c9, 43))
  console.log(JSON.stringify({
    case: 'Playback controls', repeated: true, guitarWithoutBass: true, readOnly: true,
    silent: ['unchanged', 'disabled', 'unrelated', 'invalid', 'Listen off', 'notation switch'],
  }))
}

async function checkCancellation() {
  for (const cancel of ['Listen off', 'Clear', 'N.C.', 'Open document']) {
    const waiting = await phone({ cold: cancel === 'Listen off', suspended: true })
    const { page, fixture, tapSlot, drawer, advanced, notes, selectMenuOption } = waiting
    await fixture(ordinary)
    await tapSlot()
    if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
    await advanced('♯11').tap()
    if (cancel === 'Listen off') await selectMenuOption('Listen ON')
    else if (cancel === 'Open document') await fixture(dual)
    else {
      const actions = page.locator('.mobile-keyboard details').filter({ hasText: 'Chord actions' })
      await actions.locator('summary').tap()
      await actions.getByRole('button', { name: cancel, exact: true }).tap()
    }
    assert.deepEqual(await notes(), [])
    await page.evaluate(() => {
      window.audioProof.releaseResume()
      window.audioProof.releaseLoad()
    })
    assert.deepEqual(await notes(), [], cancel)
    assert.deepEqual(waiting.errors, [])
    console.log(JSON.stringify({ case: `Pending audition → ${cancel}`, afterReady: [] }))
    await waiting.context.close()
  }
}

try {
  const warm = await phone()
  for (const fixture of [ordinary, nashville, dual, dualBoth]) {
    const result = await editSeries(warm, fixture)
    console.log(JSON.stringify({ case: fixture.name, ...result }))
    const bass = fixture.display === 'nashville' ? 36 : 43
    const edits = baseline && bass === 36 ? [[], [], []] : altered.map((notes) => expected(notes, bass))
    const selected = baseline && bass === 36
      ? (fixture === dual ? expected([62, 65, 69, 60], 45) : [])
      : expected(c9, bass)
    assert.deepEqual(result.selection, selected, fixture.name)
    assert.deepEqual(result.edits, edits, fixture.name)
  }
  await repaint(warm, 'Clear')
  await warm.fixture(bassOnly)
  await warm.tapSlot()
  assert.deepEqual(await warm.notes(), expected(c9, 43))
  await warm.page.evaluate(() => {
    const state = window.chartProof.getState()
    const { sectionId, measureId, beatId, slotId } = state.ui.selection
    const chord = state.chart.sections[0].measures[0].beats[0].slots[0].chord
    state.setSlotChord(sectionId, measureId, beatId, slotId, { ...chord, extensions: ['#11'] })
  })
  assert.equal((await warm.page.locator('.slot-group--selected .chord-symbol').textContent()).trim(), '/G')
  const hiddenEdit = await warm.notes()
  console.log(JSON.stringify({ case: bassOnly.name, hiddenEdit }))
  assert.deepEqual(hiddenEdit, baseline ? [] : expected(altered[1], 43))
  await repaint(warm, 'N.C.')
  if (!baseline) await checkControls(warm)
  assert.deepEqual(warm.errors, [])
  await warm.context.close()

  const cold = await phone({ cold: true })
  const result = await editSeries(cold, ordinary)
  assert.deepEqual(result, { selection: [], edits: [[], [], []] })
  await cold.advanced('♯13').tap()
  assert.deepEqual(await cold.notes(), [])
  await cold.page.evaluate(() => window.audioProof.releaseLoad())
  const afterLoad = await cold.notes()
  console.log(JSON.stringify({ case: 'Ordinary while loading', afterLoad }))
  assert.deepEqual(afterLoad, baseline ? [] : expected(finalChord, 43))
  assert.deepEqual(cold.errors, [])
  await cold.context.close()

  const suspended = await phone({ suspended: true })
  assert.deepEqual(await editSeries(suspended, ordinary), { selection: [], edits: [[], [], []] })
  await suspended.advanced('♯13').tap()
  assert.deepEqual(await suspended.notes(), [])
  await suspended.page.evaluate(() => window.audioProof.releaseResume())
  const afterResume = await suspended.notes()
  console.log(JSON.stringify({ case: 'Ordinary while resume is pending', afterResume }))
  assert.deepEqual(afterResume, baseline
    ? [c9, ...altered, finalChord].flatMap((notes) => expected(notes, 43)) : expected(finalChord, 43))
  assert.deepEqual(suspended.errors, [])
  await suspended.context.close()
  if (!baseline) await checkCancellation()
} finally {
  await browser.close()
}
