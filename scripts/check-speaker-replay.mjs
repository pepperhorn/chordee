// Run against the local dev server (port 5400). Use --baseline on dispatch 4f5c722.
// CHORDEE_BROWSER_MODULES=/path/to/runner/node_modules node scripts/check-speaker-replay.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(resolve(process.env.CHORDEE_BROWSER_MODULES, 'runner.cjs'))
assert.equal(require('./playwright/package.json').version, '1.64.1')
const { chromium } = require('./playwright')
const origin = `http://localhost:${process.env.CHORDEE_SPEAKER_PORT ?? 5400}`
const baseline = process.argv.includes('--baseline')
const browser = await chromium.launch()
const guitar = 'electric_guitar_jazz'
const piano = 'acoustic_grand_piano'
const bass = 'acoustic_bass'
const f7 = { root: 'F', quality: 'dom7' }
const slash = { root: 'Eb', quality: 'maj7', extensions: ['b9'], bass: 'Ab' }
const d = { root: 'D', quality: 'maj' }
const pcs = (notes) => [...new Set(notes.map(([, midi]) => midi % 12))].sort((a, b) => a - b)
const pitches = (notes) => JSON.stringify([...notes].sort(([ai, a], [bi, b]) => ai.localeCompare(bi) || a - b))

async function phone(width, height, cold = false) {
  const context = await browser.newContext({
    viewport: { width, height }, isMobile: true, hasTouch: true, deviceScaleFactor: 2,
    serviceWorkers: 'block',
  })
  context.setDefaultTimeout(8000)
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.endsWith('/smplr.js')) return route.continue()
    return route.fulfill({ contentType: 'application/javascript', body: `
      export class Soundfont {
        constructor(context, { instrument }) {
          this.instrument = instrument
          this.load = window.sampler.load.then(() => this)
        }
        start({ note }) { window.sampler.notes.push([this.instrument, note]) }
        stop() {}
      }
    ` })
  })
  await context.addInitScript((cold) => {
    const sampler = window.sampler = { notes: [], resumes: 0 }
    sampler.load = new Promise((resolve) => { sampler.release = resolve })
    if (!cold) sampler.release()
    window.AudioContext = class {
      state = cold ? 'suspended' : 'running'
      currentTime = 0
      async resume() { sampler.resumes++; this.state = 'running' }
    }
  }, cold)
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(origin)
  await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
  await page.evaluate(async () => {
    window.chartStore = (await import('/src/lib/store.ts')).useChartStore
    window.playbackStore = (await import('/src/lib/plugins/playback/playback-store.ts')).usePlaybackStore
  })
  const dock = page.locator('.mobile-keyboard')
  const speaker = dock.getByRole('button', { name: 'Replay chord', exact: true })
  const fixture = async ({ name, chord = null, nashvilleChord = null, noChord = false, readOnly = false }) => {
    await page.evaluate((data) => {
      const state = window.chartStore.getState()
      const chart = structuredClone(state.chart)
      Object.assign(chart.meta, { title: data.name, notationDisplay: data.nashvilleChord ? 'nashville' : 'chords', key: 'C' })
      const beats = chart.sections[0].measures[0].beats
      Object.assign(beats[0].slots[0], { chord: data.chord, nashvilleChord: data.nashvilleChord, noChord: data.noChord })
      Object.assign(beats[1].slots[0], { chord: data.d, nashvilleChord: null, noChord: false })
      if (data.readOnly) state.openSharedDocument(chart, { readOnly: true, canFork: false, activeShare: null })
      else state.openLocalDocument(chart)
      window.chartStore.getState().setEditMode('chord')
    }, { name, chord, nashvilleChord, noChord, readOnly, d })
    await page.getByRole('img', { name: `Chord chart: ${name}` }).waitFor()
  }
  const select = (index = 0) => page.locator('.slot-hit-area').nth(index).tap({ force: true })
  const settings = (values) => page.evaluate((values) => window.playbackStore.setState(values), values)
  const take = () => page.evaluate(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve))
    return window.sampler.notes.splice(0)
  })
  const snapshot = () => page.evaluate(() => {
    const { chart, ui: { selection }, history, historyIndex } = window.chartStore.getState()
    return { chart, selection, history, historyIndex }
  })
  const tapSpeaker = async () => {
    await speaker.tap()
    return take()
  }
  const close = async () => {
    assert.deepEqual(errors, [])
    await context.close()
  }
  return { page, dock, fixture, select, speaker, settings, take, snapshot, tapSpeaker, close }
}

function checkVoicing(notes, instrument, useBass, bassPc, expected) {
  assert.deepEqual(pcs(notes), expected)
  const [bassChannel, low] = notes[0]
  assert.equal(bassChannel, useBass ? bass : instrument)
  assert.equal(low, (useBass ? 36 : 48) + bassPc)
  assert.ok(notes.slice(1).every(([channel]) => channel === instrument))
  assert.equal(notes.filter(([channel]) => channel === bass).length, Number(useBass))
  assert.equal(new Set(notes.map(([channel, midi]) => `${channel}:${midi}`)).size, notes.length)
  assert.ok(notes.filter(([channel]) => channel === guitar).every(([, midi]) => midi >= 40 && midi <= 76))
}

async function f7Audit(phone) {
  await phone.settings({ instrument: 'guitar', useBass: true })
  await phone.fixture({ name: 'F7 audit', chord: f7 })
  await phone.select()
  const calls = [await phone.take()]
  if (baseline) assert.equal(await phone.speaker.count(), 0)
  for (let repeat = 1; repeat < 11; repeat++) {
    if (baseline) await phone.select()
    calls.push(baseline ? await phone.take() : await phone.tapSpeaker())
  }
  if (baseline) {
    for (const repeat of [2, 3, 4, 6]) {
      assert.ok(pcs(calls[repeat]).includes(7) && pcs(calls[repeat]).includes(2))
    }
    assert.deepEqual(calls[4], [[bass, 41], ...[57, 63, 67, 71, 74].map((note) => [guitar, note])])
    assert.ok(!pcs(calls[4]).includes(0))
  } else {
    for (const notes of calls) checkVoicing(notes, guitar, true, 5, [0, 3, 5, 9])
    assert.notEqual(pitches(calls[1]), pitches(calls[0]), 'speaker advances from the automatic audition')
  }
  console.log(JSON.stringify({ case: 'F7 with Guitar + Bass', baseline, calls }))
}

async function checkFittedDuplicates(run) {
  await run.fixture({ name: 'Guitar fitting duplicate', chord: { root: 'C', quality: 'min7', extensions: ['b13'] } })
  await run.select()
  const first = await run.take()
  const cycle = [first]
  for (let i = 0; i < 3; i++) {
    if (baseline) await run.select()
    cycle.push(baseline ? await run.take() : await run.tapSpeaker())
  }
  const root = [48, 51, 55, 58, 68]
  const repeated = [43, 46, 48, 51, 68]
  const third = [46, 48, 51, 55, 68]
  const expected = baseline ? [root, repeated, repeated, third] : [root, repeated, third, root]
  assert.deepEqual(cycle, expected.map((notes) => [[bass, 36], ...notes.map((note) => [guitar, note])]))
  console.log(JSON.stringify({ case: 'Cm7b13 inversion collapse after guitar fitting', baseline, cycle }))
}

async function checkLayout(width, height) {
  const run = await phone(width, height)
  await run.fixture({ name: 'Speaker layout', chord: f7 })
  await run.select(1)
  await run.take()
  const field = run.dock.getByRole('textbox', { name: 'Type chord' })
  const previous = run.dock.getByRole('button', { name: 'Previous beat' })
  const next = run.dock.getByRole('button', { name: 'Next beat' })
  await field.fill('Gm7')
  const before = await run.snapshot()
  const buttons = await Promise.all([previous, run.speaker, next].map((button) => button.boundingBox()))
  for (const box of buttons) {
    assert.deepEqual([box.width, box.height], [44, 44])
    assert.ok(box.x >= 0 && box.x + box.width <= width && box.y + box.height <= height)
  }
  assert.ok(buttons.every((box) => box.y === buttons[0].y))
  const inputBox = await field.boundingBox()
  assert.ok(inputBox.x > buttons[1].x + 44 && inputBox.x + inputBox.width <= buttons[2].x)
  await field.press('Tab')
  assert.ok(await next.evaluate((button) => document.activeElement === button))
  const notes = await run.tapSpeaker()
  checkVoicing(notes, piano, true, 2, [2, 6, 9])
  assert.deepEqual(await run.snapshot(), before)
  assert.equal(await field.inputValue(), 'Gm7')
  assert.ok(!(await field.evaluate((input) => document.activeElement === input)))
  await previous.tap()
  assert.notDeepEqual((await run.snapshot()).selection, before.selection)
  await next.tap()
  assert.deepEqual((await run.snapshot()).selection, before.selection)
  assert.deepEqual((await run.snapshot()).history, before.history)
  console.log(JSON.stringify({ case: 'Speaker and arrow hit areas', width, height, buttons, played: notes }))
  await run.close()
}

async function checkCycles(run) {
  for (const [chord, expected, bassPc] of [[f7, [0, 3, 5, 9], 5], [slash, [2, 3, 4, 7, 8, 10], 8]]) {
    for (const [instrument, name] of [['guitar', guitar], ['piano', piano]]) {
      for (const useBass of [true, false]) {
        await run.settings({ listenMode: false, instrument, useBass })
        await run.fixture({ name: `${chord.root} ${instrument} ${useBass}`, chord })
        await run.select()
        assert.deepEqual(await run.take(), [])
        const cycle = []
        for (let attempt = 0; attempt < 14; attempt++) {
          const notes = await run.tapSpeaker()
          checkVoicing(notes, name, useBass, bassPc, expected)
          if (chord.bass) assert.equal(notes[0][1], Math.min(...notes.map(([, midi]) => midi)))
          const key = pitches(notes)
          if (cycle.some((prior) => pitches(prior) === key)) {
            assert.equal(key, pitches(cycle[0]), 'the first repeat must wrap to the root voicing')
            assert.equal(pitches(await run.tapSpeaker()), pitches(cycle[1]))
            break
          }
          cycle.push(notes)
        }
        assert.ok(cycle.length >= 3 && cycle.length < 14)
        console.log(JSON.stringify({ case: 'Distinct sampler cycle', root: chord.root, instrument, useBass, cycle }))
      }
    }
  }
}

async function checkAvailability(run) {
  await run.settings({ instrument: 'guitar', useBass: true })
  await run.fixture({ name: 'Read-only Nashville', readOnly: true, nashvilleChord: { degree: '5', quality: 'dom7' } })
  await run.select()
  assert.ok(await run.dock.getByRole('textbox', { name: 'Type chord' }).isDisabled())
  const before = await run.snapshot()
  checkVoicing(await run.tapSpeaker(), guitar, true, 7, [2, 5, 7, 11])
  assert.deepEqual(await run.snapshot(), before)

  await run.fixture({ name: 'Single playable voicing', chord: { root: 'C', quality: 'maj', extensions: ['no3', 'no5'] } })
  await run.select()
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(await run.tapSpeaker(), [[bass, 36], [guitar, 60]])
  }
  for (const [name, noChord] of [['Blank', false], ['No chord', true]]) {
    await run.fixture({ name, noChord })
    await run.select()
    assert.ok(await run.speaker.isDisabled())
    await run.dock.getByRole('group', { name: 'Roots and accidentals' }).getByRole('button', { name: 'F', exact: true }).tap()
    assert.ok(await run.speaker.isDisabled())
    assert.deepEqual(await run.take(), [])
  }
  console.log(JSON.stringify({ case: 'Availability', readOnlyNashville: true, oneVoicing: true, silent: ['blank', 'N.C.', 'root-only draft'] }))
}

async function checkPending(listenMode) {
  const run = await phone(390, 844, true)
  await run.settings({ listenMode, instrument: 'guitar' })
  await run.fixture({ name: 'Delayed sounds', chord: f7 })
  await run.select()
  assert.deepEqual(await run.tapSpeaker(), [])
  assert.ok(await run.page.evaluate(() => window.sampler.resumes > 0))
  if (!listenMode) await run.dock.getByRole('button', { name: 'Next beat' }).tap()
  await run.page.evaluate(() => window.sampler.release())
  const afterLoad = await run.take()
  if (listenMode) {
    assert.deepEqual(afterLoad, [[bass, 41], ...[60, 63, 65, 69].map((midi) => [guitar, midi])])
  } else {
    assert.deepEqual(afterLoad, [])
    checkVoicing(await run.tapSpeaker(), guitar, true, 2, [2, 6, 9])
  }
  console.log(JSON.stringify({ case: 'Delayed sampler', listenMode, afterLoad }))
  await run.close()
}

try {
  const run = await phone(390, 844)
  await f7Audit(run)
  await checkFittedDuplicates(run)
  if (!baseline) {
    await checkCycles(run)
    await checkAvailability(run)
    for (const [width, height] of [[320, 568], [375, 667], [390, 844]]) await checkLayout(width, height)
    await checkPending(true)
    await checkPending(false)
  }
  await run.close()
} finally {
  await browser.close()
}
