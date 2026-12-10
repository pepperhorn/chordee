# Handoff 0026 — Long rhythm engraving (lead → Codex)

- **Date:** 2026-12-10 · **Type:** dispatch · **Status:** closed
- **Ledger:** 0026 · **Spec:** [0026](../specs/0026-long-rhythm-engraving.md) · **Plan:** [Task 0026](../plans/0026-long-rhythm-engraving.md)
- **Branch:** `orch/0026-long-rhythm-engraving` · **Worktree:** created by T3 · **PR:** [#27](https://github.com/pepperhorn/chordee/pull/27), merged as `5d7d94e`
- **Base:** `553a5fec4c46f391f178bc66dbe226e070b6b601` plus this dispatch's docs commit · **Port:** 5460

## Goal and context

Fix the editor and PDF engraving for the final two bars of the user's imported chart. Do not change the user's file. Build a synthetic two-bar fixture: 4/4, whole-duration G6 at bar 1 beat 1 with `slash.tied: true`; otherwise default slots through bar 1. Bar 2 beat 1 is quarter with no repeated chord. Beat 2 is a quarter rest. Beat 3 is a half-division rest, with a plain quarter rest flag on beat 4 as its legacy continuation. Bar 2 ends with a final barline. The preceding chart otherwise uses normal 4/4 slash notation.

## Scope and files you own

Use the plan's exact ownership and non-goals. Keep source chart data, slot IDs, editor positions, harmony, playback, and offbeat logic intact. No edits to the unrelated 0025 bracketed optional changes item and no live writes or deployment.

## Acceptance criteria

- [ ] Provide all spec evidence, including one duration-distinct whole note, a tied quarter, two correct rest glyphs, and no duplicate chord or covered attacks.
- [ ] Same-line tie between actual note anchors, split tie at a narrow wrap, and safe behavior with a rest or missing receiver. Show coverage conflict and offbeat regressions.
- [ ] An imported editable chart and read-only fixture render correctly. JSON reopening preserves the data. Actual PDF download preserves the note, tie, and rest semantics at the fit widths exercised.

## Verify with

Use the existing local Chromium runner setup in [check-editor-browser.md](../../scripts/check-editor-browser.md). Enter via toolbar Import from a fresh session, then inspect the populated ending at 390px and multi-bar width. Record the named slots' visible note/rest markers and tie endpoints. Include the proof for the existing offbeat figure and explicit-content conflict. Run standard verification again after deslop.

```bash
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" node scripts/check-editor-browser.mjs
```

Document the focused runner invocation and PDF inspection in the return handoff. Broken-base setup is an isolated build at the stated base, with the exact same synthetic fixture and check run there before testing the candidate. Expected failures are four notes where the whole span should yield one, a local tie instead of a connected or split one, and incorrect rest glyph counts or types. Both sides of this comparison are required before merge. No browser calls to production. Use a dedicated local port for each build.

## Known gotchas / decisions already made

GBrain `projects/chordee`, fact 5222, records the source scan, screenshot and SVG diagnosis. The current `slashRhythm` coverage is only invoked for authored quarter/eighth/sixteenth slots. The Markdown exporter already treats legacy Half and Whole divisions as holds, but that does not prove score or PDF engraving. The screenshot's three tiny symbols are eighth-rest glyphs, not the scan's quarter plus half. Do not solve that by changing the data fixture.

## Open questions

None that block the task. Record renderer representation decisions and any out-of-scope failures in the return handoff.

## Receiver ack

Acknowledged. I will repair the shared notation rendering for the stored whole-note G6, cross-bar tie and quarter-plus-half rests without changing chart data or beat selection. I will compare the same synthetic import on the exact broken base and candidate at narrow and wide widths, check PDF downloads and the offbeat regression, and return a draft PR. No blocking questions.
