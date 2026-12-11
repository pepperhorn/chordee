# Handoff — 0029 Mid-chart key signature changes (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0029 · [Spec](../specs/0029-mid-chart-key-signature.md) · [Plan, T1](../plans/0029-mid-chart-key-signature.md) · [Dispatch](2026-12-11-0029-mid-chart-key-signature--lead-to-codex.md) · [Scope answers](2026-12-11-0029-mid-chart-key-signature--lead-to-codex-answers.md)
- **Branch:** `orch/0029-mid-chart-key-signature`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-d960257c-d5be651f1d1e31b3`
- **PR:** [#30](https://github.com/pepperhorn/chordee/pull/30)
- **Base:** `d20b80177f14c196d485ac4e9db13685c8c5043a` (merged main)
- **Tested candidate:** `402ff65815747dc27a4b6758516d4eef92afc241`
- **Preview port:** 5490
- **Outcome:** done

## What changed

A bar can store an undoable key signature that carries across sections. Full, Compact, print and PDF engrave it after the barline and before a time change. Opening signatures use the key in effect. A change to C or Am prints naturals at the old accidental positions.

The diff is limited to the named T1 files, its two owned handoffs and the approved addition to [the shared layout hook](../../src/lib/useChartLayout.ts). Chord spelling, Nashville, Markdown, playback, voicings and transposition are outside scope.

## Proof of done

All results below are for the tested candidate on Linux with Node 22.23.5. Browser and PDF checks used Chromium 156.0.8078.4 at DPR 2 with the preview on 5490. The replay script is [check-key-signatures.mjs](../../scripts/check-key-signatures.mjs). Screenshots, the PDF, its two page rasters and the raw results are in `/tmp/chordee-0029-proof.B33gYp/candidate/` on the T3 host.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| AC1 — E♭ → A♭ → C in Full, Compact and PDF | Pass | Imported the 24-bar fixture. Full at 390 and 1280 px and Compact at 360 px showed four flats at bar 9 (one more than the opening E♭ signature) and four naturals at bar 17. SVG measurements put the flats after the start repeat and before the 3/4 time signature. The minimum measured gaps were 4 px and 13.48 px. Switched the Compact preview to print media and saw both changes in its Full print fallback. Clicked Export PDF, inspected the preview, then downloaded and rasterized the two-page A4 file. The SVG pages sent to the PDF renderer contained the same glyphs. |
| AC2 — line openings and section carry | Pass | Checked every opening in Full at both widths with Start, Section and Each Line. Start displayed the initial E♭ and the two change bars only. Section opened bar 13 with four flats and bar 21 with no accidentals. Each Line showed three flats before bar 9, four flats from bar 9 through the last opening before bar 17, four cancelling naturals at 17 and no accidentals on later openings. The bar 9 and 17 changes appeared once per view. Compact kept the first system stub and the two changes. |
| AC3 — identical chord symbols, Nashville and audition | Pass | Selected bars 9–24 before and after the edits at 1280 px. The 16 paired chord and Nashville SVG labels matched. All 16 instrument/MIDI note arrays captured at the sampler matched. This checks the audition requests, not hardware audio. |
| AC4 — edits, history, JSON and read-only share | Pass | Selected bar 9, opened Properties → Tools → Key change…, picked A♭, changed it to D♭ and removed it. Three toolbar Undo clicks restored D♭ → A♭ → absent. Three Redo clicks restored A♭ → D♭ → absent. Re-added A♭ at 9 and C at 17, exported JSON, opened a separate fixture, then re-imported the export. Both fields and glyph sets returned. Opened `/c/readonly` against an intercepted shortcode GET. The same changes rendered and the key-edit action was absent after selecting bar 9. |
| AC5 — unchanged layout and PDFs | Pass | The two parity suites passed 69 layout cases and 22,993 positions at max drift 0.00000 px. Fixed-clock Autumn Leaves and A Fine Romance PDFs were byte-identical to the unchanged main artifacts. See the negative check below. |
| AC6 — same key, hidden signature and deleted bar | Pass | Importing a same-key A♭ marker at bar 10 produced no third change. Selected bars 10 and 9 and clicked Delete. Both bars disappeared. At bar 17 the three naturals now cleared E♭, proving A♭ no longer carried forward. With Show Key Signature off there were zero accidental glyphs. Unit tests also checked cross-section carry, JSON, bar append, section reorder, Undo, meter change and Full/Compact hidden layout equality. |

The baseline PDFs came from `9c9d5b1ea09112f919359d8228d73a72c831bc3c` with the same app, scripts and assets as main `0d04df840b53baa86fc4152fe58a25b6ebf989a1`. Main's changes through `d20b801` were docs only. The clock was fixed at `2026-12-11T00:00:00Z`. Autumn Leaves was 144,232 bytes and A Fine Romance was 212,474 bytes. The script checked byte equality and saved both SHA-256 values in `results.json`.

### Must-not-break negative check

In an isolated archive of the tested candidate, forced the effective-key helper to return C♭ for the first bar of every chart (C♯ if the chart already started in C♭). Expected the unchanged-chart parity assertion to fail. The runner exited 1 at `AssertionError [ERR_ASSERTION]: sample/320 position paths`. Restored the helper and checked its bytes against the original. The unmodified candidate passed both parity suites. Full failure output is in `/tmp/chordee-0029-proof.B33gYp/broken-key-parity.log`.

## Verify with

A fresh archive of the tested SHA passed the install, type, docs and PWA checks and all 321 Vitest tests. The pre-push cleanup removed an arbitrary browser timeout and scoped the history and PDF selectors to the controls being tested. The archived checks, browser replay and parity checks passed after that cleanup.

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
