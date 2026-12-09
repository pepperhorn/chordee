import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

const widths = [[320, 568], [390, 844]]
const upperOptions = ['11', '♭11', '♯11', '13', '♭13', '♯13']
const firstSlot = (chart) => chart.sections[0].measures[0].beats[0].slots[0]

export async function checkMobilePartialsExtended(browser, {
  proof, blockExternal, openSample, importMobileChart, exportMobileChart,
}, baseline = false) {
  const phone = await browser.newContext({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  phone.setDefaultTimeout(8000)
  await blockExternal(phone)
  if (!baseline) await phone.addInitScript(() => {
    window.pdfSources = []
    const createObjectURL = URL.createObjectURL.bind(URL)
    URL.createObjectURL = (blob) => {
      if (blob.type === 'image/svg+xml;charset=utf-8') window.pdfSources.push(blob.text())
      return createObjectURL(blob)
    }
  })
  const page = await phone.newPage()
  const button = (scope, name) => scope.getByRole('button', { name, exact: true })
  const menu = button(page, 'Editor menu')
  const tools = page.locator('.mobile-keyboard')
  const field = tools.getByRole('textbox', { name: 'Type chord' })
  const builder = tools.getByRole('group', { name: 'Chord builder' })
  const key = (name) => button(builder, name)
  const drawer = tools.locator('details').filter({ hasText: 'Extensions & bass' })
  const grid = drawer.getByRole('group', { name: 'Extensions and bass options' })
  const advanced = (name) => button(grid, name)
  const undo = button(tools, 'Undo')
  const hit = (index) => page.locator('#chart-area .slot-hit-area').nth(index)
  const selectSlot = async (index = 0) => {
    if (!(await hit(index).evaluate((el) => el.closest('.slot-group--selected') !== null))) await hit(index).tap()
  }
  const selected = page.locator('#chart-area .slot-group--selected')
  const expectChord = async (text, numeric = false) => {
    assert.equal(await field.inputValue(), text)
    assert.equal((await selected.locator(numeric ? '.nashville-number' : '.chord-symbol').textContent()).trim(), text)
  }
  const expectPressed = async (keys) => {
    assert.deepEqual(await builder.locator('[aria-pressed="true"]').allTextContents(), keys)
  }
  const expectUpper = async (keys) => {
    const pressed = await grid.locator('[aria-pressed="true"]').allTextContents()
    assert.deepEqual(pressed.filter((name) => upperOptions.includes(name)), keys)
  }
  const showDrawer = async () => {
    if (!(await drawer.evaluate((details) => details.open))) await drawer.locator('summary').tap()
  }
  const exported = async (name) => {
    const chart = await exportMobileChart(page, join(proof, name + '.json'))
    await menu.tap()
    return firstSlot(chart)
  }
  const enter = async (text) => {
    await field.fill(text)
    await button(tools, baseline ? 'Next' : 'Next beat').tap()
  }

  const evidence = []
  try {
    for (const [width, height] of widths) {
      await openSample(page, width, height)
      const fixture = await exportMobileChart(page, join(proof, `extended-${width}-source.json`))
      await menu.tap()
      fixture.meta.title = `Upper and suspended chords ${width}`
      fixture.meta.key = 'C'
      fixture.meta.notationDisplay = 'chords'
      firstSlot(fixture).slash.articulation = 'accent'
      const load = async (slot) => {
        Object.assign(firstSlot(fixture), { chord: null, nashvilleChord: null, ...slot })
        await importMobileChart(page, fixture, 'extended.json')
        await selectSlot()
      }
      const snapshots = async (name) => exported(`extended-${width}-${name}`)
      await load({ chord: { root: 'G', quality: '13', bass: 'D' } })
      await showDrawer()
      const options = (await grid.getByRole('button').allTextContents()).filter((name) => upperOptions.includes(name))
      assert.deepEqual(options, baseline ? ['♭11', '♯11', '♭13', '♯13', '11', '13'] : upperOptions)
      if (!baseline) {
        for (const degree of ['11', '13']) {
          const boxes = await Promise.all([degree, `♭${degree}`, `♯${degree}`].map((name) => advanced(name).boundingBox()))
          assert.ok(boxes.every(({ y }, index) => y === boxes[0].y && (!index || boxes[index - 1].x < boxes[index].x)))
        }
      }
      await advanced('♯13').tap()
      await expectChord(baseline ? 'G13#13/D' : 'G9#13/D')
      await expectUpper(baseline ? ['♯13', '13'] : ['♯13'])
      if (width === 390) await page.screenshot({ path: join(proof, 'extended-390-upper-degrees.png'), animations: 'disabled' })
      const thirteenth = await snapshots('altered-13')
      assert.deepEqual(thirteenth, {
        ...firstSlot(fixture), chord: { root: 'G', quality: baseline ? '13' : '9', bass: 'D', extensions: ['#13'] },
      })
      await undo.tap()
      await expectChord('G13/D')
      if (!baseline) {
        assert.deepEqual(await snapshots('undo-13'), firstSlot(fixture))
        await advanced('♭13').tap()
        await expectChord('G9b13/D')
        await advanced('13').tap()
        await expectChord('G13/D')
        await expectUpper(['13'])
      }

      await load({ chord: { root: 'G', quality: '11', bass: 'D' } })
      await showDrawer()
      await advanced('♭11').tap()
      await expectChord(baseline ? 'G11b11/D' : 'G9b11/D')
      await expectUpper(baseline ? ['♭11', '11'] : ['♭11'])
      if (!baseline) {
        await advanced('♯11').tap()
        await expectChord('G9#11/D')
        await advanced('11').tap()
        await expectChord('G11/D')
        await expectUpper(['11'])

        await load({ chord: { root: 'G', quality: '13', extensions: ['#9', '#11', 'add13'], bass: 'D' } })
        await showDrawer()
        await advanced('♭13').tap()
        await expectChord('G7#9#11b13/D')
        await expectUpper(['♯11', '♭13'])
        assert.deepEqual(await snapshots('altered-ninth-and-13'), {
          ...firstSlot(fixture), chord: { root: 'G', quality: 'dom7', extensions: ['#9', '#11', 'b13'], bass: 'D' },
        })
        await undo.tap()
        await expectChord('G13#9#11add13/D')
        await advanced('♭13').tap()
        await advanced('13').tap()
        await expectChord('G13#9#11/D')
        await expectUpper(['♯11', '13'])

        await load({ chord: { root: 'G', quality: 'dom7', extensions: ['add11', 'b13'], bass: 'D' } })
        await showDrawer()
        await advanced('♯11').tap()
        await expectChord('G7b13#11/D')
        await advanced('11').tap()
        await expectChord('G11b13/D')
        await expectUpper(['11', '♭13'])
        await advanced('13').tap()
        await expectChord('G13add11/D')
        assert.equal(await advanced('add11').getAttribute('aria-pressed'), 'true')
        await undo.tap()
        await expectChord('G11b13/D')

        await load({ chord: { root: 'G', quality: '13', extensions: ['#13'], bass: 'D' } })
        await selectSlot(1)
        await selectSlot()
        await expectChord('G13#13/D')
        assert.deepEqual(await snapshots('imported-conflict-untouched'), firstSlot(fixture))
        for (const [text, degree] of [['G11♯11', 11], ['G13♭13', 13], ['G7add11♯11', 11], ['G7♭13♯13', 13]]) {
          await enter(text)
          assert.equal(await field.inputValue(), text)
          assert.equal(await tools.getByRole('alert').textContent(), `Choose a natural or altered ${degree === 11 ? 'eleventh' : 'thirteenth'}.`)
          assert.equal((await selected.locator('.chord-symbol').textContent()).trim(), 'G13#13/D')
          assert.ok(await hit(0).evaluate((el) => el.closest('.slot-group--selected')))
        }
        assert.deepEqual(await snapshots('rejected-conflict-untouched'), firstSlot(fixture))
      }

      await load({ chord: { root: 'G', quality: 'sus4' } })
      await expectChord('Gsus4')
      assert.equal(await key('7').isDisabled(), baseline)
      if (baseline) {
        await key('9').tap()
        await expectChord('Gsus9')
        await expectPressed(['sus', '9'])
        assert.equal((await snapshots('baseline-no-seventh')).chord.quality, 'sus9')
      } else {
        await key('7').tap()
        await expectChord('G7sus')
        await expectPressed(['sus', '7'])
        await key('9').tap()
        await expectChord('G9sus')
        await expectPressed(['sus', '7', '9'])
        if (width === 390) await page.screenshot({ path: join(proof, 'extended-390-ninth-suspended.png') })
        await key('9').tap()
        await expectChord('G7sus')
        await key('9').tap()
        await key('7').tap()
        await expectChord('Gsus4')
        await key('9').tap()
        await showDrawer()
        await advanced('♯9').tap()
        await expectChord('G7sus#9')
        await expectPressed(['sus', '7'])
        await key('9').tap()
        await expectChord('G9sus')

        for (const [text, quality] of [['G7sus', '7sus'], ['G9sus', '9sus'], ['Gsus9', 'sus9']]) {
          await enter(text)
          await selectSlot()
          await expectChord(quality === 'sus9' ? 'Gsus4add9' : text)
          assert.equal((await snapshots(`typed-${quality}`)).chord.quality, quality)
        }
      }

      await load({ chord: { root: 'G', quality: 'sus9', bass: 'D' } })
      const legacy = baseline ? 'Gsus9/D' : 'Gsus4add9/D'
      await expectChord(legacy)
      await expectPressed(['sus', '9'])
      await selectSlot(1)
      await selectSlot()
      assert.deepEqual(await snapshots('legacy-import'), firstSlot(fixture))
      if (!baseline) {
        await key('7').tap()
        await expectChord('G9sus/D')
        await undo.tap()
        await expectChord(legacy)
        assert.deepEqual(await snapshots('undo-legacy'), firstSlot(fixture))

        fixture.meta.notationDisplay = 'nashville'
        await load({ nashvilleChord: { degree: '5', quality: 'sus4' } })
        await key('7').tap()
        await expectChord('57sus', true)
        await key('9').tap()
        await expectChord('59sus', true)
        await expectPressed(['sus', '7', '9'])
        for (const [text, quality] of [['57sus', '7sus'], ['59sus', '9sus'], ['5sus4add9', 'sus9']]) {
          await enter(text)
          await selectSlot()
          await expectChord(text, true)
          assert.deepEqual((await snapshots(`nashville-${quality}`)).nashvilleChord, { degree: '5', quality })
        }
        const beats = fixture.sections[0].measures[0].beats
        for (const [index, quality] of ['7sus', '9sus'].entries()) {
          Object.assign(beats[index + 1].slots[0], { chord: null, nashvilleChord: { degree: '5', quality } })
        }
        await load({ nashvilleChord: { degree: '5', quality: 'sus9' } })
        await menu.tap()
        const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Export MD').tap()])
        const file = join(proof, `extended-${width}-suspended.md`)
        await download.saveAs(file)
        const markdown = await readFile(file, 'utf8')
        const spellings = ['5sus4add9', '57sus', '59sus']
        for (const text of spellings) assert.ok(markdown.includes(text))
        if (width === 390) {
          // Export from an unselected score. The rasterizer strips selected SVG groups.
          await menu.tap()
          await page.locator('#chart-area').tap({ position: { x: 4, y: 4 } })
          assert.equal(await selected.count(), 0)
          await menu.tap()
          await button(page, 'Export PDF').tap()
          const dialog = page.getByRole('dialog', { name: 'Export PDF' })
          await dialog.locator('.preview-page-badge').first().waitFor()
          const [pdf] = await Promise.all([
            page.waitForEvent('download', { timeout: 30_000 }),
            button(dialog, 'Download PDF').tap(),
          ])
          const file = join(proof, 'extended-390-suspended.pdf')
          await pdf.saveAs(file)
          assert.match((await readFile(file)).subarray(0, 8).toString(), /^%PDF-1\./)
          const rendered = await page.evaluate(async () => {
            const svgPages = await Promise.all(window.pdfSources)
            return svgPages.flatMap((svg) => [...new DOMParser().parseFromString(svg, 'image/svg+xml')
              .querySelectorAll('.nashville-number')].map((node) => node.textContent.trim()))
          })
          for (const text of spellings) assert.ok(rendered.includes(text), `PDF source missing ${text}: ${rendered.join(', ')}`)
        } else {
          await menu.tap()
        }
      }
      evidence.push({ width, height, options, alteredThirteenth: thirteenth.chord, legacy,
        checks: baseline ? 'Conflicting pressed degrees, old drawer order and no 7sus reproduced.' :
          'Both upper degrees replace in both directions, typing conflicts do not advance, Undo and slot data preserved, and suspended builder, notation and exports pass.' })
    }
    return evidence
  } finally {
    await phone.close()
  }
}
