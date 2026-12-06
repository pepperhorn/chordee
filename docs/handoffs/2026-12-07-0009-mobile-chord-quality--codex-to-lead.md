# Handoff: 0009 — Mobile chord quality correction

- **Date:** 2026-12-07
- **Type:** return
- **Outcome:** implemented and verified locally
- **Base:** `4f027e3773532f7b9ca78ccb23cb2b0e90ee2c66`
- **Branch:** `orch/0009-editor-audit-95`
- **PR:** [#11](https://github.com/pepperhorn/chordee/pull/11), existing draft
- **Dispatch:** [Mobile quality correction](2026-12-07-0009-mobile-chord-quality--lead-to-codex.md)
- **Spec and plan:** [0009 spec](../specs/0009-editor-ui-audit-fixes.md) and
  [plan](../plans/0009-editor-ui-audit-fixes.md), mobile sections at
  `f6386dd6cdfc4b35f1f344e11fcb698a4a39c7c2`
- **GBrain:** `projects/chordee`

## Scope and decisions

Only TouchControls, the focused browser regression and these handoffs changed.
The branch fast-forwarded to the pinned base before edits. The lead's three-file
follow-up remains intact. No changes to main, the port 5290 preview, live
accounts, packages, CI, or deployment.

Without a root draft, quality acts on the written chord and changes only its
`quality` field. The selected quality is announced as pressed. Tapping it again
returns before the store mutation. Root drafts belong to the selected slot,
so a draft from a different beat cannot unlock inherited or N.C. entry.
Choosing a new root still starts a replacement. A rooted replacement of N.C.
writes the new chord and clears the N.C. flag in one edit.

## Proof of done

- On the pinned pre-fix build at 390 × 844, selecting the populated Cm7 left
  all 12 quality buttons disabled. After the fix all 12 were enabled and the
  selected m7 was pressed. Tapping it on clean history left Undo disabled.
- On the fixed built editor at 390 × 844, the keypad entered Dbmaj7b9. Tapping
  m7 without changing the root produced Dbm7b9. Tapping m7 again left it
  unchanged. One Undo restored Dbmaj7b9 and the pressed maj7 button.
- A fixture with Dbmaj7b9/Ab, a bass-only flag, Nashville data and slash flags
  was imported through the app. A real Export JSON download matched the
  original slot field for field apart from `chord.quality` changing to
  `min7`.
- Empty, inherited and N.C. slots left quality disabled without a root. A
  draft from another slot did not enable it. Explicit E then m7 replaced N.C.
  with Em7. The read-only fixture kept the quality buttons disabled even after
  pressing a root and retained Cm7.
- Node 22.23.5 type check, seven docs routes, generated PWA checks, and all 43
  unit tests passed before and after orch-deslop. The cleanup used the
  validated draft directly and removed a redundant extension-state branch.
  The full six-viewport Chromium suite passed, including keyboard focus, cold
  and warm offline PDF with matching page pixels, and both HTTP New Chart paths.

## Verify with

```sh
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Run the [browser runner](../../scripts/check-editor-browser.md) with
`CHORDEE_BROWSER_PROOF` set to a fresh directory. This run's evidence lives in
`/home/shaun/.cache/chordee-mobile-quality-0009`. See `baseline.json`,
`browser-evidence.json`, `mobile-quality-flags.json`, and `verify.log`.

Physical phone and assistive-technology rechecks and a fresh independent PR
review remain lead gates. No public review or comment was posted.
