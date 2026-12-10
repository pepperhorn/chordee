# 0028 — Route layout through Pretext (Codex → lead)

- Date: 2026-12-11
- Type: return
- Ledger: 0028 · [Spec](../specs/0028-pretext-layout.md) · [Plan T1](../plans/0028-pretext-layout.md) · [Dispatch and ack](2026-12-11-0028-pretext-layout--lead-to-codex.md) · [Spike decision](2026-12-11-0028-pretext-layout--lead-to-codex-answers.md)
- Branch: `orch/0028-pretext-layout`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-6c28df21-4c90b1f417be62dc`
- PR: [#28](https://github.com/pepperhorn/chordee/pull/28), draft
- Outcome: done

## Scope and tested commits

Pretext 1.0.0 supplies layout advances and fits atomic bars on screen and in print. Print keeps its ink-overhang allowance. The production changes are confined to the Pretext pin, `src/lib/layout/`, and the operator-approved font gate in `src/lib/useChartLayout.ts`. No renderer, PDF composer, or compact view changed.

The Canvas base is `455a01d5dd9d8b6650730493d744a80db176309d`. PR #27 was already in it. The capture at `c1bce9e` used identical runtime and dependency files. Commit `8f10b2a` contains the original snapshot, which remains byte-for-byte unchanged. The editor and PDF base build at `770d08a` also used the same runtime and dependency files.

Browser proof used candidate `b487d56ab2dbfce90ad1fe3e7c6145d72afca9e1`. Commit `3b03beb920f0d8aa6bdbfa1ea96524060fdf184e` adds only a base-compatibility line to the timing harness. The standard checks and final timing ran at `3b03beb`. Verification used Ubuntu 24.04.5 on WSL2 and Node 22.23.5. Browser checks used Playwright 1.64.1 and Chromium 156.0.8078.4 with the checkout fonts.

## Proof of done

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| Plan steps 1 and 2 | Pass | The [baseline](../../src/lib/layout/parity/canvas-baseline.json) predates engine changes. The [rerun](../../src/lib/layout/parity/pretext-spike.mjs) matched all 61 Canvas advance and corrected-width cases (23 screen, 38 print). Italic `mf` measured 12 px in advance and 15.33203125 px with the preserved ink allowance, exactly the Canvas baseline. Boxes `[30,30,110,30,30]` at 60 px packed as `[[0,1],[2],[3,4]]`, including the isolated 110 px bar. |
| AC1 | Pass | `npm ls @chenglou/pretext` returned 1.0.0. Only the Pretext pin and lock entry changed. The built `dist/_astro/select.Dw3n8S_O.js` contains the Pretext measurement and rich box code from `cache.ts` and `barPacking.ts`. |
| AC2 | Pass | [Snapshot](../../src/lib/layout/parity/snapshot.mjs) matched all 56 line assignments and 12,688 numeric positions at 320, 390, 768 and 1280 px plus three print configurations. Maximum difference was 0.00000 px. On the Canvas run at `c44f272`, the temporary +2 px width on `Bb7b9#11/Ab` failed as expected. The same perturbation through the candidate's rich measurement failed on the same assertion, `dense-chords/320 lines.1.elements.0.beats.0.width` (111.01478 expected, 111.63275360424034 observed, Δ 0.61797 px). The clean candidate passed. The perturbation is scoped to a fresh Chromium page. |
| AC3 | Pass | [Cache test](../../src/lib/layout/cache.test.ts) used atomic `Bb` and `maj7` in different fonts and an explicit Vitest-only Canvas stub. The rich result matched the sum of the two natural widths (42 px in the stub) and reported one line at Infinity. |
| AC4 | Pass | [Bar-packing tests](../../src/lib/layout/barPacking.test.ts) checked atomic breaks, an oversized singleton, and the legacy section-uniform result for 84 combinations of ceilings, available widths, and gaps. The print-edge case rejects 60 px in a 59.999 px budget. |
| AC5 | Pass | Served the base and candidate sequentially on port 5480 with `scripts/check-editor-browser.mjs --serve`. In the [focused replay](../../src/lib/layout/parity/editor.mjs), Autumn Leaves loaded with 16 bars. At 390×844, tapped its first chord, then C and maj on the dock. At 1280×800, clicked the same slot, typed `Cmaj7`, and pressed Enter. In both, selection appeared, the first chord changed from `Cm7` to `Cmaj7`, and Undo restored `Cm7`. Export PDF downloaded one page at each viewport. The downloaded artwork assigned bars in groups of 3, 4, 1, 4, and 4 on both base and candidate, with all 16 bars in order. The full shared Chromium audit passed, including offline PDF, mobile editor replays, and plain HTTP. |
| AC6 | Pass | [64-bar timing](../../src/lib/layout/parity/timing.mjs) ran three alternating base/candidate trials. Each took medians of 40 batches of 16 complete layouts. The median warmed layout was 0.196875 ms on base and 0.204375 ms on candidate (+3.81%). Resetting the app's width cache before each measured layout yielded 0.24500 ms on base and 0.28000 ms on candidate (+14.29%, with Pretext's internal cache retained). With all width caches invalidated before the resize probe, the candidate made 21 Canvas or OffscreenCanvas measurements on initial layout, then zero on resize from 768 to 390 px. Line count changed from 24 to 40, including headers. |
| AC7 | Pass | Production calls `prepareWithSegments` and `measureNaturalWidth` for plain advances, `prepareRichInline` and `measureRichInlineStats(prepared, Infinity)` for rich widths, `prepareRichInline` and `layoutNextRichInlineLineRange` for bar fit, and `clearCache` after fonts load. `walkRichInlineLineRanges` is used by spike and unit probes only. Pretext reports advance, not ink bounds, and its box fit has a subpixel allowance that Chordee excludes at its strict fit boundary. |

## Decisions made

- **Font gate.** The operator extended ownership of `src/lib/useChartLayout.ts` for this gate only. The hook waits for the fonts used by the layout before measuring. On readiness or a change in requested fonts, it clears the app width cache, the print ink cache, and Pretext's cache before laying out again. In the delayed-font browser test, the unchanged editor painted all 16 bars with PetalumaScript still held and cached a 35.0068359375 px fallback width for `Cm7`. After release, PetalumaScript measured 34 px. The candidate painted zero bars and did not measure `Cm7` while the font was held. Its first painted layout measured `Cm7` at 34 px with PetalumaScript loaded.
- **Print ink.** Canvas supplies only `actualBoundingBoxLeft` and `actualBoundingBoxRight` in print layout. The existing symmetric overhang formula uses Pretext's advance. The font gate invalidates both types of cached width on font changes.
- **Bar packing.** Screen boxes include the gap and give one gap back at the right edge. Each possible window still constrains the section's uniform bar count. Print checks each candidate prefix against its own last-bar inset and includes equal-width and meter allowances before fitting. Opt-in scaling keeps its previous bypass.
- **Test scope.** The text stub is local to `cache.test.ts`. Browser snapshot, width, font, and timing probes use real Chromium font measurement.

## Reproduce

Use Node 22.23.5. After `orch-deslop`, the proof uses one font harness and no unnecessary Canvas spy wrapper. A clean install, Astro check, docs build and links, PWA artifact check, and all 287 Vitest tests passed. Scope and whitespace checks passed, and the original baseline did not change.

```sh
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm ls @chenglou/pretext

runner_dir=$(mktemp -d)
npm install --prefix "$runner_dir" --no-save --package-lock=false playwright@1.64.1 @chenglou/pretext@1.0.0
"$runner_dir/node_modules/.bin/playwright" install chromium
export CHORDEE_BROWSER_MODULES="$runner_dir/node_modules"
node src/lib/layout/parity/pretext-spike.mjs
node src/lib/layout/parity/snapshot.mjs
node src/lib/layout/parity/snapshot.mjs --perturb
```

The last command intentionally exits 1. For the editor comparison, build the Canvas base and candidate separately, then serve each at port 5480 with `CHORDEE_BROWSER_PORT=5480 node scripts/check-editor-browser.mjs --serve` and `CHORDEE_DIST` pointing to its build. Run `src/lib/layout/parity/editor.mjs --baseline` on the Canvas build with `CHORDEE_BROWSER_PROOF` set. Run `src/lib/layout/parity/editor.mjs` on the candidate with a new proof directory and `CHORDEE_BASE_EDITOR_PROOF` pointing to the base `editor.json`. The full shared audit runs without `--serve`.

For timing, copy `parity/chromium.mjs` and `parity/timing.{mjs,ts}` into the same paths in a local archive of the Canvas base and install its lockfile. Run `node src/lib/layout/parity/timing.mjs --capture /tmp/base-timing.js` from that archive. Run the same script with `--compare /tmp/base-timing.js` from the candidate.

## Follow-ups

The lead can update CLAUDE.md and the GBrain page `projects/chordee` with the exact Pretext calls, the separate print ink correction, and the font cache invalidation. Hosted checks and cross-model review were not polled. The draft is not merged or deployed.
