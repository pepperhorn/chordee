// Build each revision and start check-editor-browser.mjs --serve with its CHORDEE_DIST.
import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const mode = process.argv[2]
assert.ok(['baseline', 'candidate'].includes(mode), 'Pass baseline or candidate')
const baseline = mode === 'baseline'
const { CHORDEE_BROWSER_MODULES, CHORDEE_BUILD_SHA } = process.env
assert.match(CHORDEE_BUILD_SHA ?? '', /^[0-9a-f]{40}$/)
assert.ok(CHORDEE_BROWSER_MODULES, 'Set CHORDEE_BROWSER_MODULES to the optional runner node_modules')
const require = createRequire(join(resolve(CHORDEE_BROWSER_MODULES), 'runner.cjs'))
assert.equal(require('./playwright/package.json').version, '1.64.1')
const { chromium } = require('./playwright')
const origin = `http://localhost:${process.env.CHORDEE_BROWSER_PORT ?? 5410}`
const proof = resolve(process.env.CHORDEE_BROWSER_PROOF ?? `/tmp/chordee-0021-${mode}`)
await mkdir(proof, { recursive: true })

const widths = [[320, 568], [390, 844]]
const firstSlot = (chart) => chart.sections[0].measures[0].beats[0].slots[0]
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const parts = (page) => {
  const tools = page.locator('.mobile-keyboard')
  const drawer = tools.locator('details').filter({ hasText: 'Extensions & bass' })
  const selected = page.locator('#chart-area .slot-group--selected')
  return {
    tools, drawer, selected,
    key: (name) => button(drawer, name),
    field: tools.getByRole('textbox', { name: 'Type chord' }),
    undo: button(tools, 'Undo'),
    bass: drawer.getByRole('combobox', { name: baseline ? 'Slash bass' : 'Slash bass / Over', exact: true }),
    menu: button(page, 'Editor menu'),
    hit: page.locator('#chart-area .slot-hit-area').first(),
  }
}
const state = async (key) => key.evaluate((el) => ({
  disabled: el.disabled,
  pressed: el.getAttribute('aria-pressed') === 'true',
  color: getComputedStyle(el).color,
  background: getComputedStyle(el).backgroundColor,
}))
const written = async (selected, numeric = false) =>
  (await selected.locator(numeric ? '.nashville-number' : '.chord-symbol').textContent()).trim()

async function allowOnlyLocal(context, sharedFixture) {
  await context.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    if (sharedFixture && url.origin === 'https://apps.pepperhorn.com' && url.pathname === '/items/shortcoder') {
      assert.equal(route.request().method(), 'GET')
      return route.fulfill({
        headers: { 'access-control-allow-origin': origin },
        json: { data: [{ id: 'fixture', code: 'readonly', visibility_at_create: 'public', anonymous_payload: sharedFixture }] },
      })
    }
    return route.abort()
  })
}

async function download(page, fileName, kind = 'JSON') {
  const { menu } = parts(page)
  await menu.tap()
  const [file] = await Promise.all([page.waitForEvent('download'), button(page, `Export ${kind}`).tap()])
  const path = join(proof, fileName)
  await file.saveAs(path)
  await menu.tap()
  const content = await readFile(path, 'utf8')
  return kind === 'JSON' ? JSON.parse(content) : content
}

const browser = await chromium.launch()
const evidence = { sha: CHORDEE_BUILD_SHA, mode, chromium: browser.version(), viewports: [] }
try {
  for (const [width, height] of widths) {
    const options = { viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' }
    const phone = await browser.newContext(options)
    phone.setDefaultTimeout(8000)
    await allowOnlyLocal(phone)
    const page = await phone.newPage()
    await page.goto(origin)
    await page.getByRole('img', { name: 'Chord chart: Autumn Leaves' }).waitFor()
    assert.deepEqual(await page.evaluate(() => [innerWidth, devicePixelRatio]), [width, 2])
    const fixture = await download(page, `${width}-source.json`)
    firstSlot(fixture).slash.articulation = 'accent'
    const { tools, drawer, selected, key, field, undo, bass, menu, hit } = parts(page)
    const score = (name) => page.getByRole('img', { name, exact: true })
    let previousScore
    let imports = 0
    const expectChord = async (text, numeric = false) => {
      assert.equal(await field.inputValue(), text)
      assert.equal(await written(selected, numeric), text)
    }
    const load = async (chord, nashvilleChord = null) => {
      previousScore = await page.getByRole('img', { name: /^Chord chart:/ }).getAttribute('aria-label')
      fixture.meta.title = `Mobile extension fixture ${width}-${++imports}`
      fixture.meta.key = 'C'
      fixture.meta.notationDisplay = nashvilleChord ? 'nashville' : 'chords'
      Object.assign(firstSlot(fixture), { chord, nashvilleChord })
      await menu.tap()
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), button(page, 'Import').tap()])
      await chooser.setFiles({
        name: 'fixture.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(fixture)),
      })
      await score(`Chord chart: ${fixture.meta.title}`).waitFor()
      await menu.tap()
      if (!(await selected.count())) await hit.tap()
      if (!(await drawer.evaluate((el) => el.open))) await drawer.locator('summary').tap()
    }
    const exportChart = (label) => download(page, `${width}-${label}.json`)
    const expectSlot = async (label, changed = {}) => {
      const chart = await exportChart(label)
      const expected = structuredClone(fixture)
      Object.assign(firstSlot(expected), changed)
      assert.deepEqual(chart.sections, expected.sections)
    }
    const tapExpect = async (name, text) => {
      await key(name).tap()
      await expectChord(text)
    }
    const expectOnlyImportInHistory = async () => {
      // The real Import action adds a frame. Undo must reach the preceding chart.
      await undo.tap()
      await score(previousScore).waitFor()
      const actions = tools.locator('details').filter({ hasText: 'Chord actions' })
      if (!(await actions.evaluate((el) => el.open))) await actions.locator('summary').tap()
      await button(actions, 'Redo').tap()
      await score(`Chord chart: ${fixture.meta.title}`).waitFor()
    }
    const undoTo = async (label, text) => {
      await undo.tap()
      await expectChord(text)
      await expectSlot(label)
      await expectOnlyImportInHistory()
    }
    const unavailable = async (...names) => {
      for (const name of names) {
        assert.equal(await key(name).isDisabled(), true, name)
        assert.equal(await key(name).getAttribute('aria-pressed'), 'false', name)
        await key(name).tap({ force: true })
      }
      assert.equal(await tools.getByRole('alert').count(), 0)
    }

    const minor = { root: 'Ab', quality: 'min9', extensions: ['#11'], bass: 'Eb' }
    const legacyMinor = { ...minor, extensions: ['#11', 'add13'] }
    const promoted = { ...minor, quality: 'min13' }
    const minorText = 'Abm9#11/Eb'
    const legacyText = 'Abm9#11add13/Eb'
    const promotedText = 'Abm13#11/Eb'
    await load(minor)
    await expectChord(minorText)
    const add13 = await state(key('add13'))
    const sharp11 = await state(key('♯11'))
    assert.equal(add13.disabled, !baseline)
    assert.equal(sharp11.pressed, true)
    if (baseline) {
      await tapExpect('add13', legacyText)
      await expectSlot('broken-add13', { chord: legacyMinor })
    } else {
      assert.notEqual(add13.color, (await state(key('add4'))).color)
      await unavailable('add13', 'add11')
      await expectSlot('blocked-adds')
      await expectOnlyImportInHistory()
      await key('add13').scrollIntoViewIfNeeded()
      await page.screenshot({ path: join(proof, `${width}-upper.png`), animations: 'disabled' })
      await tapExpect('13', promotedText)
      assert.equal((await state(key('13'))).pressed, true)
      assert.equal((await state(key('♯11'))).pressed, true)
      await expectSlot('promoted-13', { chord: promoted })
      assert.ok((await download(page, `${width}-promoted.md`, 'MD')).includes(promotedText))
      await undoTo('undo-promoted-13', minorText)
      await tapExpect('11', 'Abm11/Eb')
      assert.equal((await state(key('add13'))).disabled, true)
      await tapExpect('13', 'Abm13add11/Eb')
      await expectSlot('promoted-with-natural-11', { chord: { ...promoted, extensions: ['add11'] } })

      await load(legacyMinor)
      await expectChord(legacyText)
      const selectedAdd = await state(key('add13'))
      assert.equal(selectedAdd.pressed, true)
      assert.equal(selectedAdd.disabled, false)
      await expectSlot('legacy-unchanged')
      await tapExpect('add13', minorText)
      await undoTo('undo-legacy-add-removal', legacyText)
      await tapExpect('13', promotedText)
      await expectSlot('promoted-legacy-13', { chord: promoted })
      await undoTo('undo-promoted-legacy-13', legacyText)
    }

    const omit = { root: 'C', quality: '9', extensions: ['no5', 'add4'], bass: 'F' }
    await load(omit)
    const no3 = await state(key('no3'))
    assert.equal(no3.disabled, !baseline)
    if (baseline) {
      await tapExpect('no3', 'C9add4no3/F')
      await expectSlot('broken-no3-replacement', { chord: { ...omit, extensions: ['add4', 'no3'] } })
    } else {
      await unavailable('no3')
      await expectSlot('blocked-no3')
      await expectOnlyImportInHistory()
      await tapExpect('no5', 'C9add4/F')
      await undoTo('undo-no5-removal', 'C9no5add4/F')
      await load({ ...omit, extensions: ['no3', 'add4'] })
      await unavailable('no5')
      await tapExpect('no3', 'C9add4/F')
      await tapExpect('no5', 'C9add4no5/F')
      await expectSlot('switched-omission', { chord: { ...omit, extensions: ['add4', 'no5'] } })
    }

    const d = { root: 'D', quality: 'maj' }
    const legacyAug = { ...d, extensions: ['#5'] }
    await load(d)
    const fifths = await Promise.all(['♭5', '♯5'].map((name) => state(key(name))))
    assert.ok(fifths.every(({ disabled }) => disabled === !baseline))
    if (baseline) {
      await tapExpect('♭5', 'Db5')
      await tapExpect('♯5', 'D#5')
      await expectSlot('broken-fifth-spelling', { chord: legacyAug })
    } else {
      await unavailable('♭5', '♯5')
      await expectSlot('blocked-triad-fifths')
      await expectOnlyImportInHistory()
      await tapExpect('aug', 'Daug')
      await expectSlot('d-aug', { chord: { ...d, quality: 'aug' } })
      await undoTo('undo-d-aug', 'D')
      await load({ ...d, quality: 'dom7' })
      await unavailable('♭5', '♯5')
      for (const [ext, spelling] of [['add11', 'add11'], ['♭9', 'b9']]) {
        await tapExpect(ext, 'D7' + spelling)
        await tapExpect('♭5', 'D7' + spelling + 'b5')
        assert.equal((await state(key('no5'))).disabled, true)
        await tapExpect('♯5', 'D7' + spelling + '#5')
        assert.equal((await state(key('no5'))).disabled, true)
        await tapExpect('♯5', 'D7' + spelling)
        await tapExpect(ext, 'D7')
      }
      await load(legacyAug)
      await expectChord('Daug')
      await expectSlot('legacy-aug-unchanged')
      assert.equal((await state(key('♯5'))).pressed, true)
      await unavailable('♭5', 'no5')
      await tapExpect('aug', 'Daug')
      await expectOnlyImportInHistory()
      await tapExpect('♯5', 'D')
      await undoTo('undo-legacy-aug-removal', 'Daug')

      await load(null)
      await button(tools, 'D').tap()
      await unavailable('♭5', '♯5')
      await key('add11').tap()
      await key('♯5').tap()
      assert.equal(await field.inputValue(), '')
      await expectSlot('draft-not-written')
      await button(tools, 'min').tap()
      await expectChord('Dmadd11#5')
      await expectSlot('draft-committed', { chord: { ...d, quality: 'min', extensions: ['add11', '#5'] } })

      const enter = async (text) => {
        await field.fill(text)
        await button(tools, 'Next beat').tap()
      }
      const reselect = () => hit.tap()
      await load(minor)
      await enter('Abm11#11/Eb')
      assert.equal(await tools.getByRole('alert').textContent(), 'Choose a natural or altered eleventh.')
      assert.equal(await written(selected), minorText)
      await expectSlot('invalid-typed-unchanged')
      await expectOnlyImportInHistory()
      await enter(promotedText)
      await reselect()
      await expectChord(promotedText)
      await expectSlot('typed-chord', { chord: promoted })

      await load(null, { degree: 'b6', quality: 'min9', extensions: ['#11'] })
      assert.equal(await bass.isDisabled(), true)
      await key('13').tap()
      await expectChord('b6m13#11', true)
      await expectSlot('nashville-promoted', { nashvilleChord: { degree: 'b6', quality: 'min13', extensions: ['#11'] } })
      await undo.tap()
      await expectChord('b6m9#11', true)
      await enter('b6m13#11')
      await reselect()
      await expectChord('b6m13#11', true)
      await expectSlot('typed-nashville', { nashvilleChord: { degree: 'b6', quality: 'min13', extensions: ['#11'] } })
    }

    const c = { root: 'C', quality: 'maj' }
    await load(c)
    assert.equal(await bass.count(), 1)
    await bass.selectOption('E')
    await expectChord('C/E')
    await expectSlot('slash-bass', { chord: { ...c, bass: 'E' } })
    await undoTo('undo-slash-bass', 'C')
    await phone.close()

    if (!baseline) {
      const reader = await browser.newContext({ ...options, bypassCSP: true })
      reader.setDefaultTimeout(8000)
      firstSlot(fixture).chord = { ...minor, extensions: ['no5', '#11'] }
      await allowOnlyLocal(reader, fixture)
      const shared = await reader.newPage()
      await shared.goto(origin + '/c/readonly')
      await shared.getByRole('img', { name: `Chord chart: ${fixture.meta.title}` }).waitFor()
      const { hit, drawer, key, field, undo, bass } = parts(shared)
      await hit.tap()
      await drawer.locator('summary').tap()
      assert.equal(await field.inputValue(), 'Abm9no5#11/Eb')
      for (const control of [field, undo, bass, key('13'), key('no3'), key('no5'), key('♯5'), key('add13')]) {
        assert.equal(await control.isDisabled(), true)
      }
      assert.equal(await key('no5').getAttribute('aria-pressed'), 'true')
      await key('13').tap({ force: true })
      const exported = await download(shared, `${width}-read-only.json`)
      assert.deepEqual(exported.sections, fixture.sections)
      await reader.close()
    }

    evidence.viewports.push({
      width, height, dpr: 2, add13, sharp11, no3, fifths,
      outcomes: baseline ? [legacyText, 'C9add4no3/F', 'Db5', 'D#5', 'C/E → C'] :
        [promotedText, 'Abm13add11/Eb', 'Daug', 'b6m13#11', 'C/E → C', 'Draft and read-only guards'],
    })
  }
  await writeFile(join(proof, 'evidence.json'), JSON.stringify(evidence, null, 2) + '\n')
  console.log(JSON.stringify(evidence, null, 2))
} finally {
  await browser.close()
}
