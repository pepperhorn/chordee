# Handoff: 0015 — Keep selected adds and pressed states (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0015
- **Branch:** `orch/0015-mobile-quality-keys` · **Worktree:** reuse existing T3 worktree · **Port:** 5350
- **PR:** [#17](https://github.com/pepperhorn/chordee/pull/17) · **Reviewed head:** `8854ec2ae104ff83749034754fdfa4ea01e4811e` · **Status:** closed
- **Sources:** [Review](https://github.com/pepperhorn/chordee/pull/17#pullrequestreview-6250686607), [spec](../specs/0015-mobile-quality-keys.md), [plan](../plans/0015-mobile-quality-keys.md), [original dispatch](2026-12-09-0015-mobile-quality-keys--lead-to-codex.md).

## Review fixes

- **add2 must carry across the quality path.** The keypad shouldn't make the outcome depend on tap order. F / add2 / min and F / min / add2 must both write Fmadd2. On a fresh root draft, tapping add2 should stay a draft until a quality or degree is selected. The pressed add2 must also carry when choosing a supported 7 or 9. Prefer storing the keypad add2 as a modifier on compatible chords, and accept existing typed/imported add2 quality without dropping the add or blocking a valid building key. Keeping add2 does not permit another add or stacking 6/9. Preserve any unrelated extensions and bass. Prove real and draft paths, the prior typed/imported form, the JSON and displayed result, and one-step Undo. No new schema or shared parser behavior.
- **Grey only unavailable, unselected keys.** A pressed read-only key should still communicate its current state, distinct from an unpressed disabled key. A read-only Fm7♯11 and imported selected 6/9 that is unavailable for edits must keep distinct selected colours and non-colour pressed cues without becoming clickable. Unselected incompatible keys remain grey with no warning. Check computed styles and accessible states with real fixture gestures and retain light/dark/high-contrast coverage and 44px hit targets.

Reproduce both failures on `8854ec2a` with targeted browser checks, then pass them on the candidate and rerun the full six-viewport suite, normal Node verification, and orch-deslop. Stay within the plan's existing source scope and keep the prior rules and desktop behavior. The review's separate note about pre-existing spelling round-trip ambiguity is not part of this fix. Update the return handoff, push the same feature branch and link the draft PR. No watch, merge, deploy, or live writes.
