# Handoff: 0014 — Mobile chord editor review fixes (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0014
- **Branch:** `orch/0014-mobile-chord-editor` · **Worktree:** reuse existing T3 worktree · **Port:** 5340
- **PR:** [#16](https://github.com/pepperhorn/chordee/pull/16) · **Reviewed head:** `ece2e6c8c353b454f4b46d79b9219ec4a0bcb0b0` · **Status:** closed
- **Sources:** [Exact-head review](https://github.com/pepperhorn/chordee/pull/16#pullrequestreview-6249525222) · [Spec](../specs/0014-mobile-chord-editor.md) · [Plan](../plans/0014-mobile-chord-editor.md) · [Original dispatch](2026-12-09-0014-mobile-chord-editor--lead-to-codex.md). GBrain: `projects/chordee`, current item 0014.

## Goal

The mobile keypad, score, text field, and exported chart should agree after either of the two approved edit paths below. Both failed in Chromium at 320×568 on `ece2e6c8`.

- **Bass-only transitions.** Fixture: write C, advance to an inherited beat, pick E from Slash bass so the score reads `/E`. A real change to root, quality, or tensions must now show the full edited chord, keeping E as its slash bass. Verify that 7, min, then D produce `C7/E`, `Cm7/E`, `Dm7/E` in score and text and preserve bass in JSON, with no hidden quality behind `/E`. Undo must restore intermediate edits and the original `/E` representation, one step per change. Only materialize the full chord on a real harmonic edit. Repeat/no-op taps and bass-only changes keep the flag; test those too. Preserve explicit non-target extensions and slot fields, plus compact desktop parity.
- **Number-only slots in chord display.** Fixture: enter `4m7` in Nashville display, switch to Chords, then select the written slot again. In Chords, the builder must derive its active state from that number chord when there is no absolute chord. An edit such as pressing 9 updates the existing number chord in place, stays visible after switching displays, and does not create an absolute chord or leave a stale number. Slash-bass editing remains unavailable for the numeric slot. Use the same precedence as the score/field if both representations already exist, and don't erase an alternative representation from those records. Don't add a hidden duplicate representation on keypad edits. Keep existing typed entry semantics through the shared parser and store.

## Scope and verify

Same owned source and fixture boundaries as the plan. Do not expand to shared parser/store, public schema, audio, desktop, APIs, credentials, or live data. The review's two suggestions (semantic aliases creating a history entry and the enharmonic projection of a written degree) are not required for this fix round. Add focused browser regressions that fail on `ece2e6c8` for the specific discrepancies, then pass on the candidate, and rerun the full six-viewport and Node verification with orch-deslop. Record both repros and exact candidate proof in the return handoff. Push the existing branch and link the updated draft PR. No watch, merge, or deploy.
