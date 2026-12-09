# Handoff 0023 — Connect slash stems through the beam stack (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Outcome:** done
- **Dispatch:** [0023](2026-12-09-0023-connect-beam-stems--lead-to-codex.md) at `51f907ae930f5ae479181e073b8e3473c6e4d85c`
- **Branch:** `orch/0023-connect-beam-stems` · **Port:** 5430
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-b2bd7b2d-aa580bc24f5a878c`
- **Pinned browser base:** `137c34e06cfe55b1c000d182e1313c62e97aaa67`
- **Tested implementation:** `7a67f446ec78e9af66101baa5b81b8a7ea2edd45`
- **PR:** Draft against `main`, linked from the implementation thread.

## Change and scope

Each sounded stem ends at the far edge of the last beam. Each beam spans the outer stroke edges of the first and last sounded stems. A single sounded note has its original stem length and no beam. Only `BeamedSlashGroup.tsx`, the focused browser regression, and the 0023 handoffs changed. No PDF, navigation, shared browser runner, layout or rhythm data source changed.

## Proof of done

- **Joins.** Imported the same local Cm7 chart on both builds at 390×844 CSS pixels, DPR 2. At 100% and 200% zoom the baseline ends at the nearest beam's inner edge. Candidate stem ends match the outer edge of the Cm7 eighth (−30), sixteenth (−36), and downward 32nd (+42) groups in SVG units. All stems in each stack meet that edge. Both polygon ends move by exactly 0.48 SVG units, half the active stem stroke.
- **Preservation.** The same replay checked the eighth and sixteenth triplet labels and positions, partial and all-rest groups, a single sounded slot, note counts, articulation shapes, and SMuFL weights. The Slashes toggle hides all beamed groups and restores their original geometry. Downloaded JSON preserves every fixture beat and its slash/rest/articulation data.
- **PDF.** Each build downloaded one page through the editor's Export PDF dialog. The page SVG has the measured joins, and the embedded page, rasterized at 216 dpi, changes the samples between beams at all sounded stem centers from 255 (white) to 0 (black). Samples beyond the outer edge stay 255. No print or pagination code changed.
- **Repository checks.** Plain `npm ci` on Node 22.23.5 passed for both checkouts. After orch-deslop, `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` and the full replay passed again. Astro reports 12 hints and no errors or warnings. Vitest reports 187 tests across 9 files.

## Replay

Start the candidate and pinned-base builds with the existing `scripts/check-editor-browser.mjs --serve` on ports 5430 and 5431. Use [the documented optional Playwright runner](../../scripts/check-editor-browser.md). Poppler's `pdfinfo` and `pdftoppm` must be on PATH.

```sh
CHORDEE_BROWSER_MODULES=/path/to/runner/node_modules \
  node scripts/check-beam-stems.mjs http://localhost:5431 http://localhost:5430 /path/to/proof
```

Local evidence directory is `/home/shaun/.cache/chordee-0023.d3zIfw/final`. It contains paired 100% and 200% editor screenshots, downloaded PDFs, page rasters, and `evidence.json` with SVG and pixel measurements.

## Decisions and limits

The stem and polygon share the same outer-edge calculation, so SMuFL changes keep the join aligned. The extra stem length applies only when there is a beam to meet. Triplet and articulation offsets still use the original beam reference.

Chromium touch emulation and local PDF output only. No physical phone, physical print, live app or deployment checks. No open questions.

GBrain `projects/chordee` describes the shared SVG and PDF path. No item-specific beam rule was found. No GBrain write-back from this implementer.

## Closeout

Merged as `ab39701`. Combined main passed 188 tests, the full browser suite and focused beam proof in a downloaded PDF with the new compositor. No physical print check.
