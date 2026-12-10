# Handoff 0026 — Long rhythm engraving (Codex → lead)

- **Date:** 2026-12-10 · **Type:** return · **Outcome:** done · **Status:** closed
- **Ledger:** 0026 · [Spec](../specs/0026-long-rhythm-engraving.md) · [Plan](../plans/0026-long-rhythm-engraving.md) · [Dispatch](2026-12-10-0026-long-rhythm-engraving--lead-to-codex.md)
- **Branch:** `orch/0026-long-rhythm-engraving`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-a85ce39e-b6a18914a020d85e`
- **PR:** [#27](https://github.com/pepperhorn/chordee/pull/27), merged as `5d7d94e` after [independent approval](https://github.com/pepperhorn/chordee/pull/27#pullrequestreview-6273807823)
- **Broken base:** `553a5fec4c46f391f178bc66dbe226e070b6b601`
- **Acknowledgement:** `6cc7cd3` · **Tested implementation:** `ae22338d3833c5812f7503873af893ed01d2702e`

## Goal and scope

Engrave the stored long notes, tie and rests in the editor and PDF. The diff is limited to the slash rhythm and layout modules, chord-chart engravers, focused tests and runner, and this task's two handoffs. The source file, schema, beat grid, editor controls, playback, PDF compositor, shared browser runner, dependencies, ledger and item 0025 are unchanged. No deployment or live write.

## Proof of done

- **Broken base, editor and PDF:** The exact base was built from an isolated archive. The same fixture and glyph/path assertions ran on both builds with Node 22.23.5 and Chromium 156.0.8078.4. The base reproduced all 12 targeted failures across narrow and wide editor and PDF previews. Bar 1 showed four identical slash lines, the only tie was the local `M10,6 Q20,14 30,6` path, and bar 2 showed three eighth rests. Both runs used identical fixture bytes (SHA-256 `1283857f87521ee2b239683a53b2e693170651db9ceb932be1c4ed4c1c5c0c2d`).
- **Imported score:** In fresh contexts, used the toolbar's **Import** file chooser at 390×844 (DPR 2, one bar per line) and 1280×900 (both bars on one system). `one-1-0` rendered the stemless whole slash U+E102 under the only G6. Slots `one-2-0` through `one-4-0` remained on the grid without noteheads. `two-1-0` showed one stemmed quarter slash. `two-2-0` and `two-3-0` showed U+E4E5 and U+E4E4, respectively. `two-4-0` had no glyph. The final barline remained.
- **Tie geometry:** At 1280px the rendered path joined the two noteheads on one line (SVG x 130.0 → 563.4). At 390px it ran from the whole note to the first system edge (85.3 → 376.0), and from the next system edge to the quarter note (14.0 → 58.6). Changing the landing slot to a rest or removing the landing bar yielded no path. The layout tests check anchor coordinates against the unchanged position map.
- **Conflicts and short notes:** A chord, a rest and an authored quarter in the three later beats of the whole-division bar each stayed visible. The valid half note rendered the hollow U+E103 head and a stem, with no attack on its covered beat. The offbeat figure showed two isolated eighth flags (U+E240) with a stemmed quarter between them, and the ordinary eighth pair kept its beam.
- **Selection and persistence:** At desktop width, clicked covered slot `one-2-0`, focused the score and used ArrowRight to select `one-3-0`. Exported JSON, confirmed its sections (including all IDs and slash fields) matched the imported fixture, and reimported the actual downloaded file in a fresh browser context. A local intercepted read-only share rendered the same ending with no add/remove-bar controls. External browser requests were blocked.
- **PDF preview and download:** Used the real export dialog with A4 at 50% fit (one bar per line) and 67% fit (two bars per line). In both cases the raster source consumed by **Download PDF** matched the preview's noteheads, rests, chord, final barline and tie paths. Both actual downloads were one-page PDFs. Inspected their 144 dpi Poppler rasters for the hollow whole slash, stemmed quarter, distinct quarter and half rests, and the split or connected tie. No compositor change was needed.
- **Verification:** The initial standard verification and unmodified shared browser suite passed. Deslop removed the old local tie marker and reused the stem-direction calculation. The standard checks passed again after cleanup with 282 tests in 12 files. The final focused Chromium run had zero failures, and the full unmodified shared runner passed on the tested candidate, including warm offline PDF export and mobile and read-only replays.

## Verify with

Set `CHORDEE_BROWSER_MODULES` to the Playwright 1.64.1 runner from [check-editor-browser.md](../../scripts/check-editor-browser.md). Use Node 22.23.5 and Poppler for the PDF inspection.

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
git diff --check main...HEAD
git diff --stat main...HEAD

base_dir=$(mktemp -d)
git archive 553a5fec4c46f391f178bc66dbe226e070b6b601 | tar -x -C "$base_dir"
(cd "$base_dir" && npm ci && npm run check:docs)

# Start each local server in its own terminal using these paths.
CHORDEE_DIST="$base_dir/dist" CHORDEE_BROWSER_PORT=5461 node scripts/check-editor-browser.mjs --serve
CHORDEE_BROWSER_PORT=5460 node scripts/check-editor-browser.mjs --serve

CHORDEE_BROWSER_ORIGIN=http://localhost:5461 CHORDEE_BROWSER_PROOF="$(mktemp -d)" node scripts/check-long-rhythm-render.mjs --expect-broken
CHORDEE_BROWSER_ORIGIN=http://localhost:5460 CHORDEE_BROWSER_PROOF="$(mktemp -d)" node scripts/check-long-rhythm-render.mjs
CHORDEE_BROWSER_PORT=5462 CHORDEE_BROWSER_PROOF="$(mktemp -d)" node scripts/check-editor-browser.mjs
```

Evidence is under `/tmp/chordee-0026.V6ipKE/` on the implementation host. `broken-proof` and `candidate-proof` each contain `evidence.json`, the fixture, screenshots, the two PDF downloads and their rasters. `shared-candidate` is the final shared runner output directory.

## Decisions and follow-ups

- Long spans are a rendering overlay, separate from the authored-duration validation and the document. An invalid legacy span falls back to ordinary glyphs so later explicit content stays visible. A plain quarter rest flag is consumed only as the continuation of a legacy half rest.
- Resolve ties after layout. Keep the two parts of a wrap on their own systems, so the PDF compositor can fit or paginate each row without special handling.
- GBrain context was read from `default:projects/chordee`, fact 5222. The lead can record the implementation result after merge.
- No unresolved implementation questions. Independent review and hosted CI remain with the lead.
