# Handoff: 0025 — Bracketed optional chord changes (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0025 · [Spec](../specs/0025-bracketed-optional-changes.md) · [Plan T1](../plans/0025-bracketed-optional-changes.md) · [Dispatch and ack](2026-12-11-0025-bracketed-optional-changes--lead-to-codex.md)
- **Branch:** `orch/0025-bracketed-optional-changes`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-3c392352-35d7d40491355969`
- **Dispatch base:** `1f2f065cbf35dfd25f7d2d7562005edbaa93a9c8`
- **Comparison main:** `f42baff63df6cf00c059cc3671353e3b589f43a1`
- **Tested code:** `9b2c26a52486cf949dc463b6c833e28a1a9ad4e5`. This return commit changes only this handoff.
- **Outcome:** done. [Draft PR #34](https://github.com/pepperhorn/chordee/pull/34). Round three addresses the [edge and tier review](https://github.com/pepperhorn/chordee/pull/34#pullrequestreview-6296274009) on `8365501e2c6a13cc8343042826989aa4d2264549`.
- **GBrain:** [default:projects/chordee] records the request to keep the primary timeline unchanged. The repository spec governs the implementation.

## Goal and scope

Optional chords share the primary onset grid without replacing primary chords. Each section-scoped group derives its brackets from its first and last members. Full, Compact, print and PDF show a smaller row on systems that need it.

Changes stay within the dispatch's owned files. The ack and return are the only docs changed. `DynamicInput.tsx`, the bar packer, the Compact formatter, the primary parser and playback are untouched. There is no optional audition, inline style, merge or deployment.

## Proof of done

All rows below refer to code commit `9b2c26a52486cf949dc463b6c833e28a1a9ad4e5`. Compare builds used the main SHA above. Environment was Node 22.23.5, Chromium 156.0.8078.4 via Playwright 1.64.1 at DPR 2, and Poppler for grayscale PDF rasterization. Browser runs used the 5450 dev preview and separate static builds on 5451 (main) and 5452 (candidate). Round-three evidence lives in `/tmp/chordee-0025-r3/`. The round-two negative placement replay remains in `/tmp/chordee-0025-r2/broken/`. The main layout baseline is `/tmp/chordee-0025-proof/layout-main-exact.json`.

| Criterion | Result | Check and observed evidence |
| --- | --- | --- |
| AC1 — concurrent and optional-only onsets | Pass | On the 390 px Full preview, tapped beat 3 → Chord actions → Add optional chord, saved `F#dim`, then added `Bm7b5/F` at beat 4 with Extend previous group. Beat 3 kept `F7`, and the alternate glyph centre (177.60 px) lined up with the beat 3 hit area (160.64–194.56 px). Beat 4 had no primary chord. Beat 1 kept `G6`. The sampler received the same F7 notes before and after, bass 41 and piano 65, 69, 60, 63. Saving the alternate and selecting the optional-only slot emitted no notes. See `candidate/full-390.png`, `candidate/full-1280.png`, `candidate/compact-360.png`, the PDFs and `candidate/browser-evidence.json`. |
| AC2 — brackets and continuation | Pass | On the fixed four-bar preview, each of the adjacent one-chord groups had its own pair. A group crossed bars 2–3 within one system without extra brackets. A second group crossed bars 4–5 between systems, with `(chord…` then `…chord)`. The two-bar PDF also wrapped a group. The screen minimum bracket-to-chord gap was 1.50 px and adjacent symbols in the same tier cleared one another. Tier gaps were positive in Full, Compact and the PDF. In Compact at 360 and 390 px, all eight symbols stayed inside the SVG and each group kept its partners on one tier per system. PDF preview minima stayed positive. Every marker was attached to its chord group in the SVG. The 390 px scaled six-bar chart selected beat 4 at 0.581× scale when tapped on the alternate glyph. |
| AC3 — edit, history and round trip | Pass | On the 1280 px Full preview, clicked the optional glyph, opened Tools, edited the first endpoint to `F#dim7`, then changed the second with `/Ab`. Undo restored `Bm7b5/F`, and Redo restored `Bm7b5/Ab`. Exported JSON, imported the primary-only chart, then re-imported the export. Reopening through the local GET-only shortcode fixture displayed the saved alternate, with no alternate edit targets or controls. Exported sections matched the saved chart, and the primary chords, slots, timing and slash data matched the starting fixture. See `roundtrip.json`, `readonly.json` and JSON evidence. |
| AC4 — narrow and four-bar monochrome output | Pass | Checked Full at 390 px, then set a fixed four bars per system on desktop. In the PDF dialog, set two bars for the narrow proof and four for the fixed proof. The printed counts were `[2,2,2,2]` and `[4,4]`, and the fixed screen and PDF had identical bracket and continuation assignments. The optional row used smaller glyphs and cleared primary ink. Inspected the grayscale PDF raster and Full screenshot. See `narrow-monochrome.pdf`, `narrow-monochrome-1.png`, `fixed-4-monochrome.pdf`, `fixed-4-monochrome-1.png` and `full-fixed-4-monochrome.png`. |
| Review r1 — dense placement | Pass on the candidate, expected fail on `92c0820` | The candidate again misplaced no symbols and kept every scale at or above 0.75×, with unchanged bar widths and row assignments. The round-two replay of `92c0820` found two misplaced April symbols in Full 390 and three in the four-bar PDF, and squeeze below 0.75× for `Dbm7/Ab` in Full and Compact. See round-two negative evidence and the round-three candidate browser evidence. |
| Review r2 — chart edges and PDF export | Pass on the candidate, expected fail on `8365501` | Replayed Compact AC2 at 360 and 390 px, dense long chords at those widths, and Full at 320 px. On the review head, Compact AC2 clipped up to 13.05 and 11.17 px respectively. The extra-long Compact fixtures clipped up to 28.47 px, and Full clipped 5.23 px. All four downloads for `Db7#9#11b13/Ab` at bar 4 beat 4 were blocked by “Some notation is too wide at full size.” The candidate clipped no symbols, misplaced no centres, kept the 0.75× floor and downloaded the chord with its onset guide at Auto, 4, 5 and 6 without enabling Allow scaling. See `broken/edges.log`, `candidate/browser-evidence.json` and `candidate/wide-pdf-*.pdf`. |
| Review r2 — tier order and group integrity | Pass | Tier 0 is the top line. Compact AC2 kept all bracket partners together on both tested widths. The dense fixtures split only groups that could not fit alone at 0.75×. Each split kept its original order down the tiers. SVG checks measured positive clearance to adjacent tiers, rehearsals and primary ink. See `candidate/ac2-compact-360.png`, `candidate/ac2-compact-390.png` and the layout unit tests. |
| Compact / Nashville / Markdown | Pass | Toggled Full → Compact at 360 px before and after import. Both Compact versions packed `[4,4]`. The alternate used Compact chord shapes with no edit targets. With chart key G and a local Ab signature, Nashville showed `7°` and `3ø7`. Downloaded Markdown wrote the bracketed chords after the primary grid with bar and beat positions. See `compact-360.png`, `roundtrip.md` and JSON evidence. |
| Must not break — no optional chords | Pass (candidate) | Exact main comparison matched 90 Full, Compact and print snapshots, including widths, heights, assignments and position maps. The existing snapshot suites also reported zero drift across 69 cases and 23,008 numeric positions. Fixed-clock PDFs from both builds were byte-identical for *Autumn Leaves* (`6142a94f…`) and primary-only *April Showers* at four bars (`b8a90318…`). See `layout-main-exact.json`, JSON evidence and both PDF pairs. |
| Must not break — deliberately broken | Expected fail | The `--broken` bundler fixture gives each chart an empty group and reserves 21 px on the first music system. The exact comparison failed on `sample/Full/320` with 1051 px versus 1030 px. The fixture did not modify the source tree or reach the candidate build. See `layout-broken.log`. |
| Standard verify and scope | Pass | Type check returned zero errors and zero warnings. All seven docs links, PWA artifact checks and 374 tests passed. Re-ran verification after the pre-push cleanup, including the dense browser and PDF replay. `git diff --check` and `git diff --stat main...HEAD` stayed within the owned files. |

The audition proof records note events from the browser's sampler boundary. It does not claim physical speakers, devices or production sharing were tested. Hosted checks for the new head and independent re-review are pending. No required local pre-merge proof is missing.

## Reproduce

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5450 --strictPort
```

Set `CHORDEE_BROWSER_MODULES` as in [the browser runner guide](../../scripts/check-editor-browser.md). Serve the main and candidate builds with `scripts/check-editor-browser.mjs --serve` on 5451 and 5452. Run the following from the candidate root. Capture the baseline from an archive of the comparison main SHA by copying in only `scripts/layout-parity/optional-parity.mjs` and `src/lib/layout/parity/optionalParity.ts`, then running `optional-parity.mjs --capture <baseline>` there.

```bash
CHORDEE_BROWSER_PROOF=/tmp/chordee-0025-r3/candidate node scripts/check-optional-chords.mjs
node scripts/layout-parity/optional-parity.mjs --compare /tmp/chordee-0025-proof/layout-main-exact.json
node scripts/layout-parity/optional-parity.mjs --broken /tmp/chordee-0025-proof/layout-main-exact.json
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
```

For the edge regression, serve an unmodified archive of `8365501` on 5453. From the candidate root, run `CHORDEE_BROWSER_ORIGIN=http://localhost:5453 CHORDEE_BROWSER_PROOF=/tmp/chordee-0025-r3/broken node scripts/check-optional-chords.mjs --edge-only`. It must report clipped symbols, split bracket partners and four blocked PDF downloads. Run the same mode against 5450 to focus on the fix. Use `--placement-only` for the earlier dense placement checks.

## Decisions made

- Optional tiers are assigned after the primary packer runs. The system edges take priority over the beat window. An edge-aligned chord keeps an onset guide to its beat. The 0.75× floor stays in place, and the tiers cannot change horizontal packing. A symbol that cannot fit at the floor is marked unplaced instead of being clipped. This occurred only in the synthetic oversized-label unit test, not in any review fixture.
- Tier 0 is the top line. Pack each group fragment together and use a smaller gap within a group than between groups. If a fragment cannot fit alone on one tier, split it into consecutive tiers in onset order. Only systems with optional notation reserve the extra height. Full, Compact and print use the same tier calculation.
- Adding inside an existing group extends it. Elsewhere the editor offers a new group or extension of the preceding group. End group here splits at an interior member. Removing an endpoint exposes the new endpoint, and removing the final member drops the group.
- Rebar keeps the existing primary timeline. It drops optional chords past the shortened bar end. A subdivision change keeps optional onsets exact or refuses the change. Old editors still drop the optional field on save, as accepted in the spec.

## Open questions and follow-ups

None for T1. The lead owns hosted review, merge and any GBrain write-back.
