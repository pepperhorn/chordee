# Handoff — 0029 Mid-chart key signature changes (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0029 · [Spec](../specs/0029-mid-chart-key-signature.md) · [Plan, T1](../plans/0029-mid-chart-key-signature.md) · [Dispatch](2026-12-11-0029-mid-chart-key-signature--lead-to-codex.md) · [Scope answers](2026-12-11-0029-mid-chart-key-signature--lead-to-codex-answers.md)
- **Branch:** `orch/0029-mid-chart-key-signature`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-d960257c-d5be651f1d1e31b3`
- **PR:** [#30](https://github.com/pepperhorn/chordee/pull/30)
- **Base:** `93175469402a77e67b2eb8b96a8c7aa8196156b0` (merged main)
- **Tested candidate:** `74ea90d35b75b88efe25788e2bd3d8dad1985935`
- **Preview port:** 5490
- **Outcome:** done

## What changed

A bar can store an undoable key signature that carries across sections. Full, Compact, print and PDF engrave a mid-line change after the barline and before a time change. At a line opening, the signature appears once in the clef and key slot before the barline. An explicitly stored key with the same accidentals draws no change. Moving from a nonempty signature to C or Am prints naturals at the old accidental positions.

The diff is limited to the named T1 files, its two owned handoffs and the approved addition to [the shared layout hook](../../src/lib/useChartLayout.ts). Chord spelling, Nashville, Markdown, playback, voicings and transposition are outside scope.

## Proof of done

All results below are for the tested candidate on Linux with Node 22.23.5. Browser and PDF checks used Chromium 156.0.8078.4 at DPR 2 with the preview on 5490. The replay script is [check-key-signatures.mjs](../../scripts/check-key-signatures.mjs). Screenshots, the PDF, its two page rasters and the raw results are in `/tmp/chordee-0029-r2.D4Ujew/final/` on the T3 host.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| AC1 — E♭ → A♭ → C in Full, Compact and PDF | Pass | Imported the 24-bar fixture. Full at 390 and 1280 px and Compact at 360 px showed four flats at bar 9 (one more than the opening E♭ signature) and four naturals at bar 17. Bar 9 opened a line in all seven views. Each displayed one signature in the key → 3/4 → repeat order. In Full the flats had 19.20 px of space before the digits, and the digits had 8 px before the repeat. Switched the Compact preview to print media and saw both changes in its Full print fallback. Clicked Export PDF, inspected the preview, then downloaded and rasterized the two-page A4 file. The SVG pages sent to the PDF renderer contained the same glyphs. |
| AC2 — line openings and section carry | Pass | Checked every opening in Full at both widths with Start, Section and Each Line. Start displayed the initial E♭ and the two change bars only. Section opened bar 13 with four flats and bar 21 with no accidentals. Each Line showed three flats before bar 9, four flats from bar 9 through the last opening before bar 17, four cancelling naturals at 17 and no accidentals on later openings. The bar 9 and 17 changes appeared once per view. On a new 3/4 at bar 13 the Full A♭ flats had 19.20 px before the digits, and the digits had 8 px before the barline, at both widths in Section and Each Line. Compact kept the first system stub and the two changes. |
| AC3 — identical chord symbols, Nashville and audition | Pass | Selected bars 9–24 before and after the edits at 1280 px. The 16 paired chord and Nashville SVG labels matched. All 16 instrument/MIDI note arrays captured at the sampler matched. This checks the audition requests, not hardware audio. |
| AC4 — edits, history, JSON and read-only share | Pass | Selected bar 9, opened Properties → Tools → Key change…, picked A♭, changed it to D♭ and removed it. Three toolbar Undo clicks restored D♭ → A♭ → absent. Three Redo clicks restored A♭ → D♭ → absent. Re-added A♭ at 9 and C at 17, exported JSON, opened a separate fixture, then re-imported the export. Both fields and glyph sets returned. Opened `/c/readonly` against an intercepted shortcode GET. The same changes rendered and the key-edit action was absent after selecting bar 9. |
| AC5 — unchanged layout and PDFs | Pass | The two parity suites passed 69 layout cases and 22,993 positions at max drift 0.00000 px. Fixed-clock Autumn Leaves and A Fine Romance PDFs were byte-identical to the unchanged main artifacts. See the negative check below. |
| AC6 — same key, hidden signature and deleted bar | Pass | Importing a same-key A♭ marker at bar 10 produced no third change. The relative-key regression round-tripped a B♭ marker in a Gm chart and found no drawn key region. Selected bars 10 and 9 and clicked Delete. Both bars disappeared. At bar 17 the three naturals now cleared E♭, proving A♭ no longer carried forward. With Show Key Signature off there were zero accidental glyphs. Unit tests also checked cross-section carry, JSON, bar append, section reorder, Undo, meter change and Full/Compact hidden layout equality. |

The baseline PDFs came from `9c9d5b1ea09112f919359d8228d73a72c831bc3c` with the same app, scripts and assets as main `0d04df840b53baa86fc4152fe58a25b6ebf989a1`. Main's changes through `9317546` were docs only. The clock was fixed at `2026-12-11T00:00:00Z`. Autumn Leaves was 144,232 bytes and A Fine Romance was 212,474 bytes. The script checked byte equality and saved both SHA-256 values in `results.json`.

### Review regressions

The [review of `490d83b`](https://github.com/pepperhorn/chordee/pull/30#pullrequestreview-6294277058) raised three drawing defects. The five focused assertions failed when run with the reviewed application code in an isolated archive. All five pass on the tested candidate.

| Finding | Reviewed head | Tested candidate |
| --- | --- | --- |
| Opening meter overlaps A♭ | The bar 13 layout omitted dedicated opening coordinates. The reviewer measured the old meter digits on top of the flats. | The layout test asserts room for both the effective signature width and the measured meter. The Full SVG replay measures 19.20 px between the flats and the new 3/4, at 390 and 1280 px. |
| An opening change renders after the barline | Screen, print and Compact returned an inline change at the start of a line instead of an opening signature. | All three layout cases return a negative opening X and no inline change at bars 9 and 17. The rendered bar 9 in all seven views and the PDF preview has one signature before the meter and barline. A separate inline test keeps the barline → key → meter order mid-line. |
| The relative key repeats the same signature | Round-tripping B♭ in Gm left the data intact but created 16 key-region entries. | The field still round-trips and creates no drawn change. The helper compares the signed accidental count and uses naturals only for an empty new signature. |

Red test output is in `/tmp/chordee-0029-r2.D4Ujew/reviewed-head-regressions.log`.

### Must-not-break negative check

In an isolated archive of `df2fecb` (the same layout code as the tested candidate), forced the effective-key helper to return C♭ for the first bar of every chart (C♯ if the chart already started in C♭). Expected the unchanged-chart parity assertion to fail. The runner exited 1 at `AssertionError [ERR_ASSERTION]: sample/320 position paths`. Restored the helper and checked its bytes against the original. The unmodified candidate passed both parity suites. Full failure output is in `/tmp/chordee-0029-r2.D4Ujew/broken-key-parity.log`.

## Verify with

A fresh archive of the tested SHA passed the install, type, docs and PWA checks and all 326 Vitest tests. Orch-deslop removed the redundant legacy meter-offset calculation and the obsolete line-breaking comment. The archived checks, browser replay and parity checks passed after cleanup.

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
npm run dev -- --host 0.0.0.0 --port 5490 --strictPort
# In a second shell with the same Node and runner:
CHORDEE_BROWSER_PROOF=$(mktemp -d) \
  CHORDEE_BASE_PDFS=/tmp/chordee-0029-proof.B33gYp/base \
  node scripts/check-key-signatures.mjs
```

## Decisions and follow-ups

- Keep the old opening width for the chart key. Only changed regions use the additional glyph metrics. Compact measures the actual start-repeat ink before placing the inline signature.
- Meter edits replace bars. A marker follows the replacement bar containing its old opening beat. If two markers land in one replacement bar, the later one wins. The editor has no standalone move or duplicate-bar command. No new bar command was added.
- Existing Compact repeat glyphs can extend vertically beyond their row. This change reserves horizontal space for the new signature without changing repeat glyph size.
- GBrain context — `default:projects/chordee` records the Pretext editor and PDF background. The spec and scope answers govern this work. No GBrain write.
- No open implementation questions. Hosted review and CI remain with the lead. No live share, Safari or physical phone/audio test was run.
