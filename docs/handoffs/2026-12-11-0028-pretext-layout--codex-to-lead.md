# 0028 — Route layout through Pretext (Codex → lead)

- Date: 2026-12-11
- Type: review-fix return
- Ledger: 0028 · [Spec](../specs/0028-pretext-layout.md) · [Plan T1](../plans/0028-pretext-layout.md) · [Dispatch and ack](2026-12-11-0028-pretext-layout--lead-to-codex.md) · [Spike decision](2026-12-11-0028-pretext-layout--lead-to-codex-answers.md)
- Branch: `orch/0028-pretext-layout`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-6c28df21-4c90b1f417be62dc`
- PR: [#28](https://github.com/pepperhorn/chordee/pull/28), draft
- Reviews addressed: [r1 at `75566ca`](https://github.com/pepperhorn/chordee/pull/28#pullrequestreview-6289322295), [r2 at `0d3c582`](https://github.com/pepperhorn/chordee/pull/28#pullrequestreview-6289545218)
- Tested code: `c58176c6c93234eae31cc11845f0d770a30c5312` (r2), `5e8f671ae7b3fadc8dab4e42a5d0099369c0316e` (r1)
- Outcome: both requested review rounds implemented. The separate punctuation-shaping measurement is recorded below.

## Changes

Pretext 1.0.0 supplies layout advances and fits atomic bars. Print keeps its Canvas ink allowance. The review fixes affect the approved layout and font-gate files plus `scripts/layout-parity/`. No renderer, PDF composer, compact view, CI, or dependency changes were made in this round.

- The font gate releases layout at the first font error or after 1,500 ms. A late font clears MeasurementCache, the print ink cache, and Pretext's cache and triggers a fresh layout. When the browser returns online, the gate can replace an errored bundled FontFace. Calling `load()` again on the original errored CSS face cannot retry it.
- Font changes keep the last layout mounted until a new layout is ready. That leaves the existing SVG and its scroll container in place.
- Both plain text and rich runs use Pretext's `whiteSpace: "pre-wrap"`. The new lyric fixture covers leading, trailing and doubled spaces, plus a spaces-only lyric. The [original Canvas baseline](../../src/lib/layout/parity/canvas-baseline.json) is unchanged. The [seven new cases](../../src/lib/layout/parity/canvas-whitespace-baseline.json) were captured in an archive of main `3fb6f911ce73053467a4e7b71c466919ab938785` and committed separately at `27cd2c98dda3ad6ea19953048a77bd7eac663728`. Main's app and dependency files matched pinned Canvas base `455a01d`.
- The `.mjs` runners moved to [scripts/layout-parity](../../scripts/layout-parity/). Fixtures, baselines and TypeScript entries stayed where layout tests import them.

## Verification

Ubuntu 24.04.5 on WSL2, Node 22.23.5, Playwright 1.64.1, and Chromium 156.0.8078.4. The r1 checks below used `5e8f671`. The r2 rerun is recorded separately.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| Plan steps 1 and 2 | Pass | Both Canvas-derived snapshots precede the corresponding engine changes. The [spike](../../scripts/layout-parity/pretext-spike.mjs) compared 69 string/font cases with zero advance or corrected-width failures. Italic `mf` stayed at 12 px advance and 15.33203125 px with its ink allowance. An oversized 110 px box still packed as a singleton at a 60 px limit. |
| AC1 | Pass | `npm ls @chenglou/pretext` returned 1.0.0. The built `dist/_astro/select.B6HUbom8.js` contains Pretext measurement and rich-box code. |
| AC2 | Pass for the committed fixtures | [Snapshot](../../scripts/layout-parity/snapshot.mjs) matched 63 line assignments and 14,039 positions at four screen widths and three print configurations (maximum delta 0 px). Before the whitespace fix, the new case failed at `whitespace-lyrics/320 lines.1.elements.0.beats.0.lyric.width` (24.10323 px expected, 23.1 px observed, 1.00323 px delta). The intentional +2 px chord perturbation still failed at `dense-chords/320 lines.1.elements.0.beats.0.width` (0.61797 px delta). |
| AC3 | Pass | [Cache tests](../../src/lib/layout/cache.test.ts) checked the two-font rich width and one line at Infinity, plus all four whitespace cases through plain and rich measurement. The Canvas stub is local to the unit test. |
| AC4 | Pass | [Bar-packing tests](../../src/lib/layout/barPacking.test.ts) checked oversized singletons, the legacy section-uniform rule across 84 combinations, and the strict print edge. |
| AC5 | Pass | In the [focused editor replay](../../scripts/layout-parity/editor.mjs), selected the first Autumn Leaves chord, edited it to `Cmaj7`, and used Undo to restore `Cm7` at 390×844 and 1280×800. Actual downloads matched the Canvas base's one-page PDF and ordered bar groups of 3, 4, 1, 4 and 4. No PetalumaScript measurement or bars appeared before the font was released in the normal first-paint replay. Its first painted layout used 34 px for `Cm7`, versus the old editor's 35.0068359375 px fallback. The full shared editor audit passed, including offline PDF and the plain-HTTP editor. |
| AC6 | Pass | Three alternating trials of 64-bar layouts had a warm median of 0.195938 ms on Canvas main and 0.204375 ms on the candidate (+4.31%). With the app width cache reset between layouts, the medians were 0.250 and 0.285 ms (+14.0%, retaining Pretext’s internal cache). The 768 → 390 px resize changed the line count from 24 to 40 and made zero new text measurements after 21 on first layout. |
| AC7 | Pass | Production calls `prepareWithSegments` and `measureNaturalWidth` for advances, `prepareRichInline` and `measureRichInlineStats(prepared, Infinity)` for rich widths, `prepareRichInline` and `layoutNextRichInlineLineRange` for bar fit, and `clearCache` on font readiness or recovery. `walkRichInlineLineRanges` is used by the spike and unit probes. |

### Font recovery and swap

[Chromium recovery replay](../../scripts/layout-parity/font-recovery.mjs):

- Abort and HTTP 404 each rendered all 16 bars with a 35.0068359375 px fallback advance for `Cm7`. Restoring the route and toggling offline then online remeasured it at 34 px without a reload.
- A held request rendered 16 bars with the fallback after 1,507 ms from the font load call. Releasing the request remeasured at 34 px.
- With a controlling service worker, HTTP cache disabled, PetalumaScript evicted, and the network unreachable, the offline PWA reload rendered all 16 bars. The face was in the `error` state.
- On a 1280×500 viewport, selected a slot and changed Chord to Bravura Text while its font was held. The SVG, selected slot, and 250 px scroll position survived the hold and release. Geometry changed after the font loaded.

`orch-deslop` removed redundant normal-load invalidation and scoped retry to requested bundled font names. The clean install, Astro check, docs build, PWA artifact check, and 291 Vitest tests passed. The original baseline remained byte-for-byte unchanged.

## Round 2 — A second font remains pending

Each requested font now calls the existing `refresh()` when its load resolves. Refresh only publishes after fallback and clears the same three caches. The 1,500 ms first-paint gate, aggregate success and error handlers, `loadingdone`, and online retry stay in place.

The new [Chromium regression](../../scripts/layout-parity/font-recovery.mjs) delays PetalumaScript by 3 seconds and leaves the Petaluma request unanswered. At `0d3c582`, the score appeared at fallback width and PetalumaScript reached `loaded`, but the test timed out waiting for a fresh 34 px measurement. At `c58176c`, all 16 bars rendered with a 35.0068359375 px fallback advance for `Cm7`. On PetalumaScript load, it remeasured to 34 px while the Petaluma face remained `loading`. The other font recovery cases also passed.

After `orch-deslop`, the clean install, Astro check, docs build, PWA artifact check, and all 291 Vitest tests passed at `c58176c`. The parity replay matched 63 line assignments and 14,039 positions with 0 px maximum drift. Neither baseline changed. The r2 code diff is limited to the font gate and its browser regression.

## Reproduce

Use Node 22.23.5 from the repository root.

```sh
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test

runner_dir=$(mktemp -d)
npm install --prefix "$runner_dir" --no-save --package-lock=false playwright@1.64.1 @chenglou/pretext@1.0.0
"$runner_dir/node_modules/.bin/playwright" install chromium
export CHORDEE_BROWSER_MODULES="$runner_dir/node_modules"
node scripts/layout-parity/pretext-spike.mjs
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --perturb
```

The last command intentionally exits 1. For browser checks, serve each build at port 5480 with `CHORDEE_BROWSER_PORT=5480 node scripts/check-editor-browser.mjs --serve` and `CHORDEE_DIST` set to that build. Set `CHORDEE_BROWSER_PROOF` to a fresh directory for each run. Run `node scripts/layout-parity/editor.mjs --baseline` on the Canvas base. Run `node scripts/layout-parity/editor.mjs` on the candidate with `CHORDEE_BASE_EDITOR_PROOF` pointing to the base's `editor.json`. Run `node scripts/layout-parity/font-recovery.mjs` on the candidate. The full shared audit runs without `--serve`.

For timing or recapturing the whitespace fixture, archive main `3fb6f91`, install its lockfile, and copy `scripts/layout-parity/{chromium,snapshot,timing}.mjs` plus `src/lib/layout/parity/{fixtures,snapshot,timing}.ts` into their original paths in the archive. Capture timing there with `node scripts/layout-parity/timing.mjs --capture /tmp/base-timing.js`. Compare from the candidate with `node scripts/layout-parity/timing.mjs --compare /tmp/base-timing.js`. For the whitespace snapshot, run `node scripts/layout-parity/snapshot.mjs --capture --whitespace-only` in the archive with `CHORDEE_BASE_SHA` set to the full main SHA above. The capture will not overwrite an existing baseline file.

## Open review note

The authorized `pre-wrap` fix restores literal spaces. It does not remove every difference in shaping across Pretext segments. A separate Chromium check of `AV.  To; VA, To? To! Ta—Va (AV) / To:A; Ta.` at CSS `13px Georgia` measured 240.92529296875 px in Canvas and 239.28125 px in Pretext (1.64404296875 px delta). That string is outside the committed parity matrix. No Canvas advance fallback or shaping workaround was added. The lead can decide whether to accept this difference or scope a further change. Making the manual snapshot a CI job was not part of this round.

GBrain context: `projects/chordee`. Hosted checks and review on the new head are for the lead. The draft is not merged or deployed.
