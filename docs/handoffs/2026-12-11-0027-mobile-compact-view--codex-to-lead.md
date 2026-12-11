# Handoff: 0027 — Mobile compact view (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0027 · [Spec](../specs/0027-mobile-compact-view.md) · [Plan, T1](../plans/0027-mobile-compact-view.md) · [Dispatch](2026-12-11-0027-mobile-compact-view--lead-to-codex.md) · [Answers](2026-12-11-0027-mobile-compact-view--lead-to-codex-answers.md)
- **Branch:** `orch/0027-mobile-compact-view`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-defd619b-b79283f481bb51ec`
- **PR:** [#29](https://github.com/pepperhorn/chordee/pull/29)
- **Base:** `d9abecc`
- **Tested code:** `e5a68bf875b1fa91e469eca1be7982ca803c9ca1`. The following commit changes only this handoff.
- **Outcome:** done. Awaiting cross-model re-review and CI.

## Goal and scope

Compact is an opt-in reading view. It fits four bars where measured ink allows, enlarges chords, and hides the slash row on systems of plain quarters. Full remains the default. The header switch preserves the bar at the top of the viewport. Chart JSON, undo history, Full engraving, print and PDF stay independent of the view preferences.

Changes stay in the owned layout and chart components, UI preference slice, formatter, Wake Lock hook, fixtures, browser runner and handoffs. No chart schema, dependency, PDF module, spec, plan or ledger changes. Mid-chart key changes are out of scope per the [answers](2026-12-11-0027-mobile-compact-view--lead-to-codex-answers.md).

## Review round 2

[Changes requested on `0e610f1`](https://github.com/pepperhorn/chordee/pull/29#pullrequestreview-6291134089). Tested `e5a68bf875b1fa91e469eca1be7982ca803c9ca1` on Linux, Node 22.23.5, Chromium 156.0.8078.4. The accidental assertions ran at 360 px portrait and DPR 2.

- **Old head failed.** The same SVG ink check on the `0e610f1` build found inline sharps 6 px and flats 3 px below the digit or bass-letter baseline. The bass-only glyph was 17.4 px against its 29 px pitch letter. See `/tmp/chordee-0027-r2-base-browser.log`.
- **Revised code passed.** Compact uses chord-symbol flats, naturals and sharps (U+ED60–U+ED62) and subtracts measured descent from inline placement. In the Petaluma and Bravura override fixtures, all 24 measured accidentals met the 1 px limit. Root and bass pitch accidentals both used 29 px. The root accidental keeps its raised tier above the suffix, with at least 2.25 px of ink clearance. The root assertion measures that tier, separate from the inline baseline.
- **Font coverage.** Fontconfig reported U+ED60–U+ED66 in the bundled PetalumaText, BravuraText and Bravura. Chromium rejected BravuraText's cmap, so the Compact font stack uses Bravura before PetalumaText. Chromium reported the actual rendered faces as `Petaluma Text` and `Bravura`, respectively.
- **AC4 and AC11.** Inspected the 360 px screenshots and checked every chord accidental in the SVG. AC4's eight accidentals aligned while the long chords still packed 2 + 2. AC11's fifteen Compact accidentals kept the raised clearance and Stock kept all sixteen ordinary `b` or `#` characters in the original spelling. See `long-chords-360.png`, `chord-style-compact-360.png` and `chord-style-stock-360.png` in `/tmp/chordee-0027-r2-final/`.

After `orch-deslop`, type, docs and PWA checks, 311 tests and both Chromium suites passed. Cleanup moved the font choice outside the segment loop and reused the augmented-triad decision. All 69 Full and print parity cases matched with 0.00000 px maximum drift. Fixed-clock PDF exports remained byte-identical (SHA-256 `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`). Raw Compact measurements are in `/tmp/chordee-0027-r2-final/evidence.json` and the Full report is in `/tmp/chordee-0027-r2-full/browser-evidence.json`. Real phones, Safari and physical Wake Lock remain unverified.

## Review round 1

[Changes requested on `d4e7b55`](https://github.com/pepperhorn/chordee/pull/29#pullrequestreview-6290982837). The same regression fixtures ran on the old build and on `73778463eb95aa7bcd326e570c579b55f53855a5`. Linux, Node 22.23.5, Chromium 156.0.8078.4, 360 px portrait at DPR 2 for the engraving checks.

| Finding | `d4e7b55` | Revised code |
| --- | --- | --- |
| Beamed marcato (AC3) | Fail. In both stem directions the wedge intersected the beam-side envelope by 1.37 px for eighths and 5.57 px for sixteenths. | Pass. All four wedges clear the outer beam by 4.50 px. The rhythm sweep counts the full beam stack and the rendered wedge ink. |
| Accidentals (AC4, AC11) | Fail. Five formatter tests found missing SMuFL accidentals in altered extensions, bass notes and bass-only symbols. | Pass. Compact uses the same SMuFL glyphs for roots, extensions and bass, with 2.25 px of clearance in the measured layout. The browser also checks the rendered glyphs in `Bb7(#9b13)`. Stock retains the exact `formatChord` text. |
| Tuplet number and bracket (AC3) | Fail. Down-stem eighth triplet and sixteenth sextuplet numbers were inside the beam-side envelope. The unbeamed quarter triplet had no bracket. | Pass. The down-stem numbers clear the beams by 4.50 px. The unbeamed bracket clears stems by 7.30 px and the numeral clears both bracket arms by 4.50 px. Layout reserves these marks above or below the rhythm row. |

Old-head output is in `/tmp/chordee-0027-r1-base-browser.log` and `/tmp/chordee-0027-r1-base-glyph.log`. Revised measurements are in `/tmp/chordee-0027-r1-final/evidence.json` and the 360 px capture is `review-rhythm-360.png` in the same directory.

After the `orch-deslop` pass, the type, docs, PWA and unit checks passed (310 tests). The pass simplified accidental tokenization and factored tuplet measurement out of the event loop. Both browser suites passed on the revised tree. The original 63 Full and print cases and six *A Fine Romance* cases had 0 changed line assignments and 0.00000 px drift. The fixed-clock PDF exports remained byte-identical (SHA-256 `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`). The Full browser report is in `/tmp/chordee-0027-r1-full/browser-evidence.json`.

## Initial proof of done

All rows passed on `e07e89671a48a594ee1a316ddc1dc03171382b4a` on Linux with Node 22.23.5 and Chromium 156.0.8078.4. The browser runner used the built editor, touch emulation at phone sizes and DPR 2. Raw results and PNG/PDF files are in `/tmp/chordee-0027-compact-final/`.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| AC1 | Pass | Imported *A Fine Romance* and switched to Compact at 360, 390 and 430 px. All eight systems held four equal-width bars at each width. See `romance-{full,compact}-{360,390,430}.png` and the parity results below. |
| AC2 | Pass | The E♭ chart showed three key accidentals, one clef and only the five short staff lines in the opening stub. No rhythm lanes. SVG root height rose from 19 to 29 px (1.53×). In the time-change fixture, 3/4 appeared at the overridden bar while the key stub stayed at the start. |
| AC3 | Pass | At 360 px, the flagged eighth and following quarter rest had 16.60 px horizontal clearance. The stemmed quarter/quarter-rest/half-rest bar had at least 28.21 px between events. Chord-to-stem/flag or beam clearance in the three fixture bars was 4.50 / 11.50 / 4.16 px. Chromium rendered the marcato, accented anticipation, beam, cross-system tie, quarter rest and half note in the 5/4 bar. The receiving bar rendered four plain slashes. The all-quarter section had no rhythm lane. See `rhythm-360.png`. |
| AC4 | Pass | The altered-symbol and four-chord fixture packed as 2 + 2 at 360 px. All measured chord extents cleared the next symbol and the bar end. The root remained 29 px. See `long-chords-360.png`. |
| AC5 | Pass | Fresh profiles at 390 and 1280 px opened in Full. Compact survived reload. Toggling back produced identical exported chart JSON with a fixed export clock and left Undo enabled. The store test checks chart and history references and history index directly. |
| AC6 | Pass | At 360 px, tapped a chord and pressed the key-picker shortcut in Compact. No dock, selection, bar action or picker appeared. Switched to Full, selected the first chord of the third section, entered G7, and switched back. G7 appeared with the same bar 2.5 px from the top. Returning to Full kept it 2 px from the top. See `anchored-edit-360.png`. |
| AC7 | Pass | Clicked Export PDF and Download PDF in each mode. Both files were byte-identical with a fixed clock (144,232 bytes, SHA-256 `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`). Chromium print media hid the Compact SVG and showed the Full SVG. |
| AC8 | Pass | Opened an intercepted anonymous read-only share. Full was selected initially, the read-only banner remained on switch, and Compact rendered all 32 bars. No live share endpoint was used. |
| AC9 | Pass | 64 bars at 390 px, Chromium CDP 4× CPU throttle. Twelve Full-to-Compact layout runs had a 7.75 ms median against the 100 ms target. This measures layout time, separate from DOM painting. |
| AC10 | Pass | The rhythm chart initially hid its lyrics at 360 px. Clicked Lyrics and saw “Cold and clear” with 7.40 px above it clear of the rhythm ink. Reloaded and reopened the fixture. The Lyrics button stayed pressed and the lyric rendered. See `lyrics-360.png`. |
| AC11 | Pass | Stock displayed `Fm7`, `Edim7`, `Abmaj7` and `Am7b5`. Switching back gave `Fm7`, `E°7`, `AbΔ7` and `Aø7`. Each tested symbol-to-digit gap was 2.09 px. The stacked flat cleared the suffix by 2.25 px. Full's chord labels and the chart export matched before and after. |
| AC12 | Pass | The present stub logged request, release on hide, request on visibility return, and release on exit. The missing stub logged nothing and the rejecting stub logged two requests. In both cases the chart rendered without a Wake Lock error or prompt. |

## Must not break

- Captured the *A Fine Romance* Full snapshot at base `1165d29` before changing the engine. The baseline is in its own commit `f93969f` and covers 360, 390 and 430 px plus three print configurations.
- Broke Full on `f93969f` by setting `chartPaddingX: 6` inside `computeLayout` after the print guard. The existing runner exited 1 as expected. It reported `sample/320 lines.0.elements.0.width: expected 238.4, got 250.39999999999998 (Δ 12.00000 px)`. Reverted the perturbation. Raw output is in `/tmp/chordee-0027-broken-parity.txt`.
- Candidate `e07e89671a48a594ee1a316ddc1dc03171382b4a` matched the 0028 baseline across 63 line assignments and 14,039 numeric positions with 0.00000 px maximum drift. The separate *A Fine Romance* baseline matched six line assignments and 8,954 positions with 0.00000 px drift. No line assignments changed.

## Verification commands

The commands below are from the initial implementation run. The review rounds reran the same commands with their own proof directories, listed above. On Node 22.23.5, `npm ci --legacy-peer-deps` ran before implementation. After `orch-deslop`, the verification commands passed against the final code tree. Astro reported zero errors. Vitest passed 305 tests.

```sh
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
CHORDEE_BROWSER_PROOF=/tmp/chordee-0027-compact-final node scripts/check-compact-view.mjs --serve
CHORDEE_BROWSER_PROOF=/tmp/chordee-0027-full-final node scripts/check-editor-browser.mjs
```

The Compact runner starts the built-editor server on 5470 via `scripts/check-editor-browser.mjs --serve`. The Full runner also completed its desktop, mobile, shared and offline flows. Its results are in `/tmp/chordee-0027-full-final/browser-evidence.json`. The T3 shared-preview click timed out. The isolated Chromium run provided the click-through and captured artifacts.

The `orch-deslop` pass removed unused Compact layout fields and grouped the rhythm-render loop. It also checked the draft PR and handoff wording. The verification above passed after those changes.

## Decisions and follow-ups

- Compact packs chords and rhythm from measured SVG ink. Pretext supplies advances and row fit. Only Canvas ink bounds and the existing glyph geometry reserve overhang.
- The browser print lane keeps the existing Full SVG. PDF export uses the unmodified PDF and print layout paths.
- Phones, Safari and physical Wake Lock were not tested. No deployment or live service check.
- GBrain context: `projects/chordee` records that 0026 added long notes, duration-specific rests and ties without changing chart data. Compact reuses that engraving model. No GBrain write.
