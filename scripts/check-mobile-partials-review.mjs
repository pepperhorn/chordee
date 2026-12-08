import assert from 'node:assert/strict'
import { join } from 'node:path'

const phone = { isMobile: true, hasTouch: true, deviceScaleFactor: 2, viewport: { width: 390, height: 844 } }
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const themes = ['light', 'dark', 'high-contrast']

function dock(page) {
  const tools = page.locator('.mobile-keyboard')
  const drawer = tools.locator('details').filter({ hasText: 'Extensions & bass' })
  const selected = page.locator('#chart-area .slot-group--selected .chord-symbol')
  const field = tools.getByRole('textbox', { name: 'Type chord' })
  return {
    tools,
    drawer,
    key: (name) => button(tools.getByRole('group', { name: 'Chord builder' }), name),
    root: (name) => button(tools.getByRole('group', { name: 'Roots and accidentals' }), name),
    extra: (name) => button(drawer, name),
    select: async (index = 0) => {
      const hit = page.locator('#chart-area .slot-hit-area').nth(index)
      if (!(await hit.evaluate((el) => el.closest('.slot-group--selected') !== null))) await hit.tap()
    },
    open: async () => {
      if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
    },
    chord: async (text) => {
      const value = await field.inputValue()
      assert.equal(value, text)
      if (text) assert.equal((await selected.textContent()).trim(), text)
      else assert.equal(await selected.count(), 0)
      return value
    },
    undo: () => button(tools, 'Undo').tap(),
  }
}

async function disabledStyles(pressed, unpressed, baseline) {
  const state = (key) => key.evaluate(async (el) => {
    getComputedStyle(el).backgroundColor
    await Promise.all(el.getAnimations().map((animation) => animation.finished))
    const css = getComputedStyle(el)
    const { width, height } = el.getBoundingClientRect()
    return {
      colors: [css.backgroundColor, css.color, css.opacity], underline: css.textDecorationLine,
      pressed: el.getAttribute('aria-pressed'), disabled: el.disabled, title: el.getAttribute('title'),
      width, height,
    }
  })
  const [on, off] = await Promise.all([state(pressed), state(unpressed)])
  assert.deepEqual([on.pressed, off.pressed], ['true', 'false'])
  assert.ok([on, off].every((key) => key.disabled && key.title === null && key.width >= 44 && key.height >= 44))
  if (baseline) assert.deepEqual(on.colors, off.colors)
  else {
    assert.notEqual(on.colors[0], off.colors[0])
    assert.equal(on.underline, 'underline')
    assert.equal(off.underline, 'none')
  }
  return { on, off }
}

export async function checkMobilePartialsReview(browser, {
  origin, proof, blockExternal, openSample, importMobileChart, exportMobileChart,
}, baseline = false) {
  const context = await browser.newContext(phone)
  context.setDefaultTimeout(8000)
  const reader = await browser.newContext({ ...phone, bypassCSP: true, serviceWorkers: 'block' })
  reader.setDefaultTimeout(8000)
  try {
    await blockExternal(context)
    const page = await context.newPage()
    const ui = dock(page)
    const save = async (name) => {
      const chart = await exportMobileChart(page, join(proof, name + '.json'))
      await button(page, 'Editor menu').tap()
      return chart
    }
    const slots = (chart) => chart.sections[0].measures[0].beats.map((beat) => beat.slots[0])
    const exported = async (name, index, chord) => assert.deepEqual(slots(await save(name))[index].chord ?? null, chord)
    await openSample(page, 390, 844)
    const fixture = await save('partials-review-source')
    fixture.meta.title = 'Mobile add2 and legacy audition'
    const [written, blank, imported, legacy] = slots(fixture)
    written.chord = { root: 'F', quality: 'maj' }
    blank.chord = null
    blank.nashvilleChord = null
    imported.chord = { root: 'F', quality: 'add2', extensions: ['#11'], bass: 'A' }
    legacy.chord = { root: 'F', quality: '69', extensions: ['add4'] }
    await importMobileChart(page, fixture, 'partials-review.json')
    await ui.select()
    await ui.open()
    await ui.extra('add2').tap()
    await ui.chord('Fadd2')
    assert.equal(await ui.extra('add2').getAttribute('aria-pressed'), 'true')
    assert.equal(await ui.extra('6/9').isDisabled(), true)
    assert.equal(await ui.key('7').isDisabled(), baseline)
    assert.equal(await ui.key('9').isDisabled(), baseline)
    if (!baseline) {
      await ui.key('9').tap()
      await ui.chord('F9add2')
      await ui.undo()
      await ui.chord('Fadd2')
    }
    await ui.key('min').tap()
    const add2BeforeMin = await ui.chord(baseline ? 'Fm' : 'Fmadd2')
    await exported('add2-before-min', 0, baseline ? { root: 'F', quality: 'min' } :
      { root: 'F', quality: 'min', extensions: ['add2'] })
    await ui.undo()
    await ui.chord('Fadd2')
    await ui.undo()
    await ui.chord('F')

    await ui.key('min').tap()
    await ui.open()
    await ui.extra('add2').tap()
    await ui.chord('Fmadd2')
    await exported('add2-after-min', 0, { root: 'F', quality: 'min', extensions: ['add2'] })
    await ui.undo()
    await ui.chord('Fm')

    await ui.select(1)
    await ui.root('D').tap()
    await ui.open()
    await ui.extra('add2').tap()
    const draftAfterAdd2 = await ui.chord(baseline ? 'Dadd2' : '')
    await exported('add2-draft', 1, baseline ? { root: 'D', quality: 'add2' } : null)
    await ui.key('min').tap()
    await ui.chord(baseline ? 'Dm' : 'Dmadd2')
    await exported('add2-draft-committed', 1, baseline ? { root: 'D', quality: 'min' } :
      { root: 'D', quality: 'min', extensions: ['add2'] })
    await ui.undo()
    await ui.chord(baseline ? 'Dadd2' : '')

    await ui.select(2)
    await ui.chord('Fadd2#11/A')
    await exported('add2-import-unchanged', 2, imported.chord)
    await ui.open()
    assert.equal(await ui.extra('add2').getAttribute('aria-pressed'), 'true')
    const importedDegreeKeysEnabled = await Promise.all(['7', '9'].map((degree) => ui.key(degree).isEnabled()))
    assert.deepEqual(importedDegreeKeysEnabled, [!baseline, !baseline])
    if (!baseline) {
      await ui.key('7').tap()
      await ui.chord('F7add2#11/A')
      await ui.key('9').tap()
      await ui.chord('F9add2#11/A')
      await exported('add2-import-extended', 2, { root: 'F', quality: '9', extensions: ['add2', '#11'], bass: 'A' })
      await ui.undo()
      await ui.chord('F7add2#11/A')
      await ui.undo()
      await ui.chord('Fadd2#11/A')
      await exported('add2-import-undo', 2, imported.chord)
      await ui.open()
      await ui.extra('add4').tap()
      await ui.chord('F#11add4/A')
      assert.equal(await ui.extra('add2').getAttribute('aria-pressed'), 'false')
      assert.equal(await ui.extra('6/9').isDisabled(), true)
      await ui.undo()
      await ui.chord('Fadd2#11/A')
    }

    await ui.select(3)
    await ui.open()
    const legacyStyle = await disabledStyles(ui.extra('6/9'), ui.extra('♯9'), baseline)
    await ui.extra('6/9').evaluate((el) => el.click())
    await ui.chord('F6/9add4')
    await exported('disabled-legacy-unchanged', 3, legacy.chord)

    const shared = structuredClone(fixture)
    shared.meta.title = 'Read-only Fm7 audition'
    slots(shared)[0].chord = { root: 'F', quality: 'min7', extensions: ['#11'] }
    await blockExternal(reader, shared)
    const share = await reader.newPage()
    await share.goto(origin + '/c/readonly', { waitUntil: 'networkidle' })
    await share.getByRole('img', { name: 'Chord chart: Read-only Fm7 audition' }).waitFor()
    const locked = dock(share)
    await locked.select()
    await locked.chord('Fm7#11')
    const readOnlyStyles = []
    for (const theme of themes) {
      assert.equal(await share.locator('html').getAttribute('data-theme'), theme)
      const primary = await disabledStyles(locked.key('min'), locked.key('sus'), baseline)
      await locked.open()
      const advanced = await disabledStyles(locked.extra('♯11'), locked.extra('♭9'), baseline)
      assert.equal(await locked.tools.getByText(/unavailable/i).count(), 0)
      readOnlyStyles.push({ theme, primary, advanced })
      await locked.drawer.locator('summary').tap()
      if (theme !== themes.at(-1)) {
        await button(share, 'Editor menu').tap()
        await button(share, 'Theme').tap()
        await button(share, 'Editor menu').tap()
      }
    }
    await locked.key('min').evaluate((el) => el.click())
    await locked.open()
    await locked.extra('♯11').evaluate((el) => el.click())
    await locked.chord('Fm7#11')
    await button(share, 'Editor menu').tap()
    assert.equal(await button(share, 'Undo').isDisabled(), true)
    return { baseline, legacyStyle, readOnlyStyles, add2BeforeMin,
      draftAfterAdd2: draftAfterAdd2 || 'unwritten', importedDegreeKeysEnabled }
  } finally {
    await reader.close()
    await context.close()
  }
}
