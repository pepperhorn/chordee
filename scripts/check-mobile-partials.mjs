import assert from 'node:assert/strict'
import { join } from 'node:path'

const THEMES = ['light', 'dark', 'high-contrast']

export async function checkMobilePartials(browser, {
  proof, blockExternal, openSample, mobileDockGeometry, contrast, importMobileChart, exportMobileChart,
}, baseline = false) {
  const phone = await browser.newContext({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  phone.setDefaultTimeout(8000)
  await blockExternal(phone)
  const page = await phone.newPage()
  const tools = page.locator('.mobile-keyboard')
  const button = (scope, name) => scope.getByRole('button', { name, exact: true })
  const menu = button(page, 'Editor menu')
  const root = (name) => button(tools.getByRole('group', { name: 'Roots and accidentals' }), name)
  const key = (name) => button(tools.getByRole('group', { name: 'Chord builder' }), name)
  const undo = button(tools, 'Undo')
  const field = tools.getByRole('textbox', { name: 'Type chord' })
  const drawer = tools.locator('details').filter({ hasText: 'Extensions & bass' })
  const advanced = (name) => button(drawer, name)
  const bassName = baseline ? 'Slash bass' : 'Slash bass / Over'
  const bass = drawer.getByLabel(bassName, { exact: true })
  const selectSlot = async (index = 0) => {
    const hit = page.locator('#chart-area .slot-hit-area').nth(index)
    if (!(await hit.evaluate((el) => el.closest('.slot-group--selected') !== null))) await hit.tap()
  }
  const selected = page.locator('#chart-area .slot-group--selected .chord-symbol')
  const expectChord = async (text) => {
    assert.equal(await field.inputValue(), text)
    assert.equal((await selected.textContent()).trim(), text)
  }
  const showDrawer = async () => {
    if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
  }
  const exportCurrent = async (name) => {
    const chart = await exportMobileChart(page, join(proof, name + '.json'))
    await menu.tap()
    return chart
  }
  const firstChord = (chart) => chart.sections[0].measures[0].beats[0].slots[0].chord
  const expectExport = async (name, chord) => assert.deepEqual(firstChord(await exportCurrent(name)), {
    root: 'F', ...chord,
  })
  const theme = async (name) => {
    if (await page.locator('html').getAttribute('data-theme') === name) return
    await menu.tap()
    for (let step = 0; step < THEMES.length; step++) {
      await button(page, 'Theme').tap()
      if (await page.locator('html').getAttribute('data-theme') === name) break
    }
    await menu.tap()
    assert.equal(await page.locator('html').getAttribute('data-theme'), name)
  }
  const swatches = (locator) => locator.evaluate(async (el) => {
    getComputedStyle(el).backgroundColor
    await Promise.all(el.getAnimations().map((animation) => animation.finished))
    const css = getComputedStyle(el)
    return {
      bg: css.backgroundColor, ink: css.color, opacity: Number(css.opacity),
      underline: css.textDecorationLine, focusedOutline: el.matches(':focus-visible') && css.outlineStyle !== 'none',
      disabled: el.disabled, title: el.getAttribute('title'),
    }
  })

  const appearance = []
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      await openSample(page, width, height)
      await theme('light')
      await selectSlot()
      await root('F').tap()
      await expectChord('Fm7')
      if (!baseline) {
        await key('dim').tap()
        await expectChord('Fdim7')
      }
      for (const name of THEMES) {
        await theme(name)
        const geometry = await mobileDockGeometry(page)
        await key(baseline ? 'maj' : 'sus').focus()
        await page.keyboard.press('Tab')
        const [red, neutral, off, on, grey] = await Promise.all(
          [root('F'), root('C'), key('maj'), key(baseline ? 'min' : 'dim'), key(baseline ? 'sus' : '9')].map(swatches),
        )
        const notice = await tools.getByText(/unavailable|choose a builder family/i).allTextContents()
        const ratios = { selected: contrast(on.ink, on.bg), idle: contrast(off.ink, off.bg) }
        assert.equal(grey.disabled, true)
        if (baseline) {
          assert.deepEqual(notice, ['sus 7 unavailable'])
          assert.equal(on.bg, red.bg)
          assert.equal(off.bg, neutral.bg)
          assert.equal(grey.title, 'sus 7 unavailable')
        } else {
          assert.deepEqual(notice, [])
          assert.equal(await tools.locator('button[title]').count(), 0)
          assert.equal(grey.bg, neutral.bg)
          assert.ok(grey.opacity < 1)
          assert.equal(on.focusedOutline, true)
          assert.equal(on.underline, 'underline')
          assert.ok(Object.values(ratios).every((ratio) => ratio >= 4.5))
          if (name === 'high-contrast') assert.equal(on.bg, red.bg)
          else {
            assert.notEqual(off.bg, neutral.bg)
            assert.notEqual(on.bg, red.bg)
          }
        }
        const screenshot = join(proof, `mobile-partials-${width}-${name}.png`)
        await page.screenshot({ path: screenshot })
        appearance.push({ width, height, theme: name, ratios, notice, red, neutral, off, on, grey, undo: geometry.keys[10], screenshot })
      }
      if (!baseline) {
        await showDrawer()
        const buttons = drawer.getByRole('button')
        const fits = await buttons.evaluateAll((nodes) => nodes.every((node) => {
          const { x, right, width, height } = node.getBoundingClientRect()
          const label = document.createRange()
          label.selectNodeContents(node)
          return width >= 44 && height >= 44 && x >= 0 && right <= innerWidth &&
            label.getBoundingClientRect().width <= width
        }))
        assert.equal(fits, true)
        if (width === 390) {
          await bass.scrollIntoViewIfNeeded()
          await page.screenshot({ path: join(proof, 'mobile-partials-drawer.png') })
        }
        await drawer.locator('summary').tap()
        await key('9').evaluate((el) => el.click())
        await expectChord('Fdim7')
        await undo.tap()
        await expectChord('Fm7')
        await undo.tap()
        await expectChord('Cm7')
        await selectSlot(1)
        await root('D').tap()
        await root('Flat').tap()
        await tools.getByText('D♭ → quality', { exact: true }).waitFor()
      }
    }

    if (baseline) {
      await key('min').tap()
      await key('9').tap()
      await expectChord('F9')
      await showDrawer()
      const duplicates = { add2: await advanced('add2').count(), sixNine: await advanced('6/9').count() }
      assert.deepEqual(duplicates, { add2: 2, sixNine: 2 })
      await advanced('♯9').tap()
      await advanced('6/9').first().tap()
      await advanced('no3').tap()
      await advanced('no5').tap()
      await advanced('add4').tap()
      await advanced('add13').tap()
      await expectChord('F9#96/9no3no5add4add13')
      const pileup = firstChord(await exportCurrent('baseline-pileup'))
      assert.deepEqual(pileup, { root: 'F', quality: '9', extensions: ['#9', '6/9', 'no3', 'no5', 'add4', 'add13'] })
      return { appearance, duplicates, pileup }
    }

    await theme('light')
    const fixture = await exportCurrent('mobile-partials-source')
    fixture.meta.title = 'Mobile partials audition'
    const firstSlot = fixture.sections[0].measures[0].beats[0].slots[0]
    firstSlot.chord = { root: 'F', quality: '9', bass: 'A' }
    await importMobileChart(page, fixture, 'partials.json')
    await selectSlot()
    await showDrawer()
    assert.equal(await drawer.getByText('Other chord types').count(), 0)
    const grid = drawer.getByRole('group', { name: 'Extensions and bass options' })
    const options = await grid.getByRole('button').allTextContents()
    assert.deepEqual(options, [
      '♭5', '♯5', '♭9', '♯9', '11', '♭11', '♯11', '13', '♭13', '♯13', 'no3', 'no5', 'add2', 'add4', 'add11', 'add13',
      'add9', 'aug', 'm7♭5', 'm(maj7)', 'aug7', 'sus2', '6/9', '6', 'm6',
    ])
    assert.equal(await grid.getByLabel(bassName, { exact: true }).count(), 1)
    assert.equal(await advanced('6/9').isDisabled(), true)
    await advanced('♯9').tap()
    await expectChord('F7#9/A')
    await expectExport('ninth-altered', { quality: 'dom7', extensions: ['#9'], bass: 'A' })
    await undo.tap()
    await expectChord('F9/A')
    await showDrawer()
    await advanced('♭9').tap()
    await advanced('♯9').tap()
    await expectChord('F7b9#9/A')
    await expectExport('ninth-combined', { quality: 'dom7', extensions: ['b9#9'], bass: 'A' })
    await key('9').tap()
    await expectChord('F9/A')
    await expectExport('ninth-natural', { quality: '9', bass: 'A' })
    await undo.tap()
    await expectChord('F7b9#9/A')
    await showDrawer()
    await advanced('♭9').tap()
    await expectChord('F7#9/A')
    await advanced('♯9').tap()
    await expectChord('F7/A')
    await advanced('13').tap()
    await advanced('♯9').tap()
    await expectChord('F13#9/A')
    await key('9').tap()
    await expectChord('F13/A')
    await advanced('no3').tap()
    assert.equal(await advanced('no5').isDisabled(), true)
    await expectChord('F13no3/A')
    await advanced('no3').tap()
    assert.equal(await advanced('no5').isEnabled(), true)
    await advanced('no5').tap()
    await expectChord('F13no5/A')
    assert.equal(await advanced('no3').isDisabled(), true)
    await expectExport('omission-selected', { quality: '13', extensions: ['no5'], bass: 'A' })
    await undo.tap()
    await expectChord('F13/A')
    await showDrawer()
    await advanced('add2').tap()
    assert.equal(await advanced('add13').isDisabled(), true)
    await expectChord('F13add2/A')
    await advanced('add4').tap()
    await expectChord('F13add4/A')
    await expectExport('add-extension', { quality: '13', extensions: ['add4'], bass: 'A' })
    await undo.tap()
    await expectChord('F13add2/A')
    await showDrawer()
    await advanced('add2').tap()
    await key('maj').tap()
    await advanced('add9').tap()
    await expectChord('Fadd9/A')
    assert.equal(await advanced('♯9').isDisabled(), true)
    assert.equal(await advanced('6/9').isDisabled(), true)
    await advanced('add2').tap()
    await expectChord('Fadd2/A')
    await expectExport('add-replaced', { quality: 'maj', extensions: ['add2'], bass: 'A' })
    await undo.tap()
    await expectChord('Fadd9/A')
    await showDrawer()
    await advanced('add11').tap()
    await expectChord('Fadd11/A')
    assert.equal(await advanced('6/9').isDisabled(), true)
    await advanced('add11').tap()
    await advanced('6/9').tap()
    await expectChord('F6/9/A')
    for (const name of ['♯9', '♭5', 'no3', 'no5', 'add2', 'add9', 'add13']) assert.equal(await advanced(name).isDisabled(), true)
    assert.equal(await key('7').isDisabled(), true)
    assert.equal(await key('9').isDisabled(), true)
    await bass.selectOption('Bb')
    await expectChord('F6/9/Bb')
    await expectExport('standalone-six-nine', { quality: '69', bass: 'Bb' })
    await undo.tap()
    await expectChord('F6/9/A')
    await root('D').tap()
    await root('Flat').tap()
    await expectChord('Db6/9/A')
    await key('min').tap()
    await expectChord('Dbm/A')
    await undo.tap()
    await expectChord('Db6/9/A')

    firstSlot.chord = { root: 'F', quality: '9', extensions: ['#9', '6/9', 'no3', 'no5', 'add2', 'add4'], bass: 'A' }
    await importMobileChart(page, fixture, 'legacy-partials.json')
    await selectSlot()
    await selectSlot(1)
    await selectSlot()
    await expectExport('legacy-selection-unchanged', firstSlot.chord)
    const conflicts = [
      ['F9#9', 'Choose a natural or altered ninth.'],
      ['F76/9', 'Use 6/9 on its own.'],
      ['F6/9add4', 'Use 6/9 on its own.'],
      ['F7no3no5', 'Use one omission.'],
      ['F7add2add4', 'Use one add.'],
      ['Fadd9add4', 'Use one add.'],
    ]
    for (const [text, message] of conflicts) {
      await field.fill(text)
      await field.press('Enter')
      assert.equal(await tools.getByRole('alert').textContent(), message)
      assert.equal(await field.getAttribute('aria-invalid'), 'true')
      assert.equal(await field.inputValue(), text)
      assert.equal((await selected.textContent()).trim(), 'F9#96/9no3no5add2add4/A')
    }
    await expectExport('legacy-rejected-typing', firstSlot.chord)
    await undo.tap()
    await selectSlot()
    await expectChord('Db6/9/A')

    fixture.meta.notationDisplay = 'nashville'
    firstSlot.chord = null
    firstSlot.nashvilleChord = { degree: '4', quality: '9' }
    await importMobileChart(page, fixture, 'nashville-partials.json')
    await selectSlot()
    await field.fill('4m9b9')
    await button(tools, 'Next beat').tap()
    assert.equal(await tools.getByRole('alert').textContent(), 'Choose a natural or altered ninth.')
    assert.equal(await page.locator('#chart-area .slot-group--selected .nashville-number').textContent(), '49')
    await showDrawer()
    await advanced('♭9').tap()
    const numeric = await exportCurrent('nashville-ninth')
    assert.deepEqual(numeric.sections[0].measures[0].beats[0].slots[0].nashvilleChord, {
      degree: '4', quality: 'dom7', extensions: ['b9'],
    })
    return { appearance, options, conflicts, journeys: 'Ninth replacement, combined ninth, 13, omissions, adds, 6/9, slash bass, legacy and Nashville passed.' }
  } finally {
    await phone.close()
  }
}
