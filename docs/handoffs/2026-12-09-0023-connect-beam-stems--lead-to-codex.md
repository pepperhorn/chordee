# Quick handoff 0023 — Connect slash stems through the beam stack

- **Date:** 2026-12-09 · **Type:** quick · **Status:** closed
- **Branch:** `orch/0023-connect-beam-stems` · **Worktree:** created by T3
- **Base:** `137c34e06cfe55b1c000d182e1313c62e97aaa67` · **Port:** 5430

## Goal

In the phone screenshots, straight eighth beams have a stepped joint at their ends and the upper stripe on sixteenth notes floats above the stems. The SVG currently ends each stem at the inner edge of the nearest beam and draws all additional levels farther away. Make the slash stems and beams read as one connected figure.

## Files you own

`src/components/chord-chart/BeamedSlashGroup.tsx`, an adjacent geometry/test module only if needed, a new focused `scripts/check-beam-stems.mjs` or scratch browser fixture, and the 0023 handoffs. Do not edit shared layout, rhythm entry, glyph preferences, global CSS, or the existing browser suites. PDF #23 owns separate rendering and export modules.

## Acceptance criteria

- Visible stems reach the far edge of the last beam in both directions, including inner stems for multiple beams. The beam ends align with the outer stroke edges of the first and last sounded stems, not half a stem inside. No spike or seam beyond the beam.
- Show the reported Cm7 eighth/sixteenth figures at mobile zoom, and also verify down-stems and 32nds. Keep the underlying slash/rest/articulation data, SMuFL weights and grouping. The eighth and sixteenth triplet labels and hidden/rested slots must not shift incorrectly. Do not invent stems on rests or extra beams on a single sounded note.
- Works in the editor and exported notation through the same SVG, without modifying print pagination.

## Verify with

Run on Node 22.23.5 with plain `npm ci`, then `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`. Replay a real local chart on the pinned base and the candidate at 390px and magnified scale, assert the two endpoint and multi-beam y joins from actual SVG, and check a downloaded PDF or its rendered page raster represents the same joins. Include out-of-scope limits for physical devices. Run orch-deslop, reverify, push and open/link a draft PR. No watch, merge, live calls, or deploy.

GBrain `projects/chordee` was checked for prior project context. No separate beam rule was found.

## Receiver ack

I’ll extend sounded slash stems through the far edge of the beam stack and align the beam ends with the outer stem edges. I’ll compare the pinned base and candidate in the local mobile editor and PDF output. PDF, navigation and shared runner sources are out of scope. No open questions.
