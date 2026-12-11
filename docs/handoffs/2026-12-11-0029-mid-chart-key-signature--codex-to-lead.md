# Handoff — 0029 Mid-chart key signature changes (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0029 · [Spec](../specs/0029-mid-chart-key-signature.md) · [Plan, T1](../plans/0029-mid-chart-key-signature.md) · [Dispatch](2026-12-11-0029-mid-chart-key-signature--lead-to-codex.md)
- **Branch:** `orch/0029-mid-chart-key-signature`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-d960257c-d5be651f1d1e31b3`
- **Base:** `dbc54ef58e4dad220a4f67a462217683e5fda608`
- **Preview port:** 5490
- **Outcome:** blocked

## Goal

Draw an editable bar-level key signature in Full, Compact, print and PDF. Carry it across sections and leave chord spelling, Nashville and playback on the chart key.

## Scope and blocker

This branch contains the dispatch acknowledgment and this return. No application code changed. The owned implementation paths are in [Plan T1](../plans/0029-mid-chart-key-signature.md). The shared Full and PDF layout hook, [`src/lib/useChartLayout.ts`](../../src/lib/useChartLayout.ts), is outside that list.

The hook resolves the active clef size and PDF glyph overrides, then passes one numeric `clefKeySigWidth` for the chart key. The [layout configuration](../../src/lib/layout/types.ts) carries neither the clef scale nor the accidental size for later keys. With a starting key of C and the clef hidden, the [print width](../../src/lib/layout/printWidths.ts) is 8 px regardless of the clef size and accidental ratio. The engine cannot recover either metric from that width. The [glyph settings](../../src/lib/glyphs/registry.ts) let users change both independently. A default estimate would not reserve the space required by the active engraving settings.

## Acceptance criteria and proof

Baseline `9c9d5b1` has the same application, assets and scripts as local `main` at `0d04df840b53baa86fc4152fe58a25b6ebf989a1`. Checks ran on Linux with Node 22.23.5 and Chromium 156.0.8078.4 where applicable. No candidate exists.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| AC1 | Not run | No candidate E♭ → A♭ → C Full, Compact or PDF render. |
| AC2 | Not run | No candidate opening signatures or section carry tested. |
| AC3 | Not run | No candidate SVG text or audition comparison. |
| AC4 | Not run | No candidate add/change/remove, history, JSON or read-only share flow. |
| AC5 | Baseline pass. Candidate and broken case not run. | The two existing parity suites reported zero drift. Fixed-clock baseline PDFs were captured. See below. |
| AC6 | Not run | No candidate same-key, hidden-signature or deletion check. |

Local preview at 5490 opened on the Full Autumn Leaves chart at 1280×800. The baseline PDF replay opened Export PDF, waited for its preview and downloaded Autumn Leaves. It then imported the existing A Fine Romance parity fixture in a fresh context and downloaded its PDF the same way. No changed journey could run.

## Verification

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules node scripts/layout-parity/snapshot.mjs
CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules node scripts/layout-parity/snapshot.mjs --romance
```

- Baseline pass. Astro reported zero errors, docs linked all seven articles, the PWA check passed and all 311 tests passed.
- Baseline parity pass. The standard comparison recorded 63 line assignments and 14,039 numeric positions. A Fine Romance recorded six line assignments and 8,954 numeric positions. Both had maximum drift of 0.00000 px.
- Baseline PDF capture pass, at fixed clock `2026-12-11T00:00:00Z`. Reusable runner and files are in `/tmp/chordee-0029-proof.B33gYp/`. Autumn Leaves was 144,232 bytes with SHA-256 `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`. A Fine Romance was 212,474 bytes with SHA-256 `cc957bca13a84a9984cadfeba6d15e707da00a2fcb80643d7f60d880164231e7`.
- Must-not-break negative proof not run. It needs the candidate effective-key helper. Override it to change bar 1 in every fixture and expect an altered line assignment or an offset beyond 0.5 px. Undo the override and require zero drift and byte-identical PDFs on the candidate before merge.
- Orch-deslop covered the documentation. There is no candidate diff to review or re-verify.

## Open question and next step

Can T1 own `src/lib/useChartLayout.ts` only to pass signature sizing inputs into the engine? Keep the current width for charts without changes. Feed the existing scale and glyph settings to the new width calculation. No change to the PDF rasterizer, chord data or playback is needed.

Baseline inspection also found append and delete actions for measures and reordering for sections. It found no standalone move or duplicate bar command. This handback proposes no new bar actions.

GBrain context — `default:projects/chordee` describes the Pretext-based editor and PDF export. The repo spec and plan govern the feature. No GBrain write.
