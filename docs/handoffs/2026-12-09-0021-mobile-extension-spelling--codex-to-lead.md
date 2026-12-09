# Handoff: 0021 — Mobile extension spelling and availability (Codex → lead)

- **Date:** 2026-12-09
- **Type:** return
- **Ledger:** 0021 · **Spec:** [0021](../specs/0021-mobile-extension-spelling.md) · **Plan:** [0021](../plans/0021-mobile-extension-spelling.md) · **Dispatch:** [0021](2026-12-09-0021-mobile-extension-spelling--lead-to-codex.md)
- **Branch:** `orch/0021-mobile-extension-spelling` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-ca66b48b-fd986de1cdb86d0c`
- **Base:** `28482f930a1e68dbad7d6bc877cfd1651abce1b2` · **Dispatch:** `b5a97c93fd959d137ecdf7948fbdf565c4ea2a2f`
- **Commits:** acknowledgement `4d1feae`, tested code `c769764b967a650c26be17654a9d4592e8ccb6a2`
- **PR:** [Draft PR #22](https://github.com/pepperhorn/chordee/pull/22)
- **Outcome:** partial. Focused acceptance passes. The shared browser assertions need integration after 0019, then exact-head review and hosted checks.

## Goal and scope

Make mobile extension keys offer the structural spelling, keep disallowed keys quiet, and preserve the written chord and slot data. The change owns `TouchControls.tsx`, `mobileChordPartials.ts`, `constants.ts`, `utils.ts`, `nashville.ts`, `voicings/bridge.ts`, their relevant tests, and the separate [focused browser replay](../../scripts/check-mobile-extension-spelling.mjs). It does not change the compact keypad layout or rules, playback triggers, stored data on load, dependencies, CI, deployment, the ledger, or shared browser files assigned to 0019.

## Proof of done

The same replay ran against separate built copies of the pinned base and tested code with Node 22.23.5 and Playwright 1.64.1 / Chromium 156.0.8078.4. It used the bundled Autumn Leaves fixture, imported the reported chord states, and ran signed out at 320×568 and 390×844 CSS pixels, DPR 2. External routes were blocked, including the read-only request that the runner fulfilled with a local fixture. The replay compared selected score symbols, input text, pressed/disabled state and downloaded JSON sections. The full-section comparison includes slot IDs, the fixture's accent and untouched neighbors. After checking a disabled key or a real edit, it used Undo to distinguish edits from the separate import history frame.

| Spec criterion | Broken base | Candidate |
| --- | --- | --- |
| 1. Structural upper degrees | Tapping enabled `add13` on `Abm9#11/Eb` wrote `Abm9#11add13/Eb`. | `add11` and `add13` are disabled there. **13** writes `Abm13#11/Eb` in the field, score, Markdown and JSON. **11 → 13** keeps a natural 11 as `add11`. A written legacy `add13` remains removable. Explicit **13** replaces the legacy add and a single Undo restores the original JSON. |
| 2. Omissions | `no3` was enabled and replaced `no5`. | Both competing omission directions are blocked. Remove the selected omission to choose the other. `no5` is disabled with either altered fifth. Disabled taps neither change JSON nor add an Undo frame. |
| 3. Fifth alterations and augmentation | Both fifth keys were enabled on D and wrote `Db5` then `D#5` with root D in JSON. | Both are grey on a triad or seventh. Written `add11` and ♭9 each unlock them. The named key writes `Daug`, while the equivalent imported shape displays `Daug` and retains raw `maj + #5` in JSON. Its selected ♯5 can be removed and undone. The round-trip tests preserve a literal D♯ root. |
| 4. Slash bass | The control was labeled `Slash bass`. | The same native combobox is labeled `Slash bass / Over`. Selecting E writes `C/E` without typing, and Undo restores C and removes the bass property. The read-only and Nashville controls remain disabled. |

Unit tests cover family and degree preservation, upper/add gates, fifth and omission states, typing conflicts, canonical parsing and Nashville round-trips. The written root-position MIDI from the voicing code is `[68, 71, 75, 78, 82, 86, 89]` for both the legacy and promoted A♭ chord, and `[62, 66, 70]` for both D-augmented shapes. The browser replay also verified a staged root draft that writes nothing until a quality is chosen, valid typed Chords and Nashville edits, rejected typed `Abm11#11/Eb` with no history, and a read-only fixture that exports unchanged.

Same-host evidence is at `/tmp/chordee-0021-baseline-28482f9/evidence.json` and `/tmp/chordee-0021-candidate-c769764/evidence.json`. The sibling files include captures, downloaded JSON, Markdown and the candidate verification log. The browser used local emulation. Physical phones, native keyboards and physical audio were not tested.

## Verify with

Run on Node 22.23.5, with plain `npm ci` in both the candidate and an archive or separate checkout of the pinned base.

```bash
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_DIST=dist CHORDEE_BROWSER_PORT=5410 node scripts/check-editor-browser.mjs --serve
```

Use the unchanged static server with the appropriate `dist` for each run. In another terminal on the candidate branch, using the optional Playwright 1.64.1 install from [the browser runner notes](../../scripts/check-editor-browser.md):

```bash
CHORDEE_BROWSER_MODULES=/path/to/runner/node_modules \
CHORDEE_BROWSER_PORT=5410 CHORDEE_BROWSER_PROOF=/tmp/chordee-0021-proof \
CHORDEE_BUILD_SHA=<sha-of-build-being-served> \
node scripts/check-mobile-extension-spelling.mjs <baseline-or-candidate>
```

The candidate chain passed with 244 tests. Orch-deslop simplified structural-family checks and removed a redundant assertion wrapper, then the exact code commit passed the chain and focused replay again. The ownership audit found no changes to 0018 playback or 0019 navigation/shared scripts. The PR head adds only this return handoff to the tested code. The verification log and focused browser evidence for that head go in `/tmp/chordee-0021-pr22-final/`.

## Decisions and merge gates

- Canonical 11/13 qualities retain the seventh and third or suspension of the current family. Thirteenth implies the ninth but not a natural 11. Preserving a written natural 11 during promotion uses the existing `add11` token, without creating a second add. A shape without a preserving structural quality, such as `Caug#11`, cannot promote with the 13 key.
- Legacy augmented display is formatting only. Selecting a chart or the already-active named quality is a no-op. An explicitly selected legacy alteration remains removable. The original playback algorithms and voicing cycle are unchanged.
- GBrain `[default:projects/chordee]` records the keyboard-optional workflow and single Extensions & bass drawer. No GBrain write by the implementer.
- `scripts/check-editor-browser.mjs`: candidate lookups in the read-only, entry contract, entry builder and review fixtures need exact `Slash bass / Over`. Keep old labels for historical baselines that still use them. `--mobile-entry-only` stops at the old label with `slashBass: 0`. In the fifth test, after tapping ♭5 over the combined altered ninth, assert `no5` is disabled and ♭5 is still pressed. Tap ♯5 directly, then assert ♭5 is off and `no5` is still disabled. Keep the same exported `Cm7b9#9#5/Gb`.
- `scripts/check-mobile-partials.mjs`: update candidate bass locators to the new label and preserve baseline locators. Replace the no3 → no5 replacement case with a disabled no5 while no3 is active, explicit no3 removal, then no5 and Undo back to `F13/A`. On `F13add2/A`, assert `add13` is disabled and the chord is unchanged. If keeping the add-replacement exercise, use `add4` to reach `F13add4/A` and Undo to `F13add2/A`.
- The unchanged `--mobile-partials-extended` and `--mobile-partials-review` replays pass. `--mobile-partials-only` times out on the old exact bass label before reaching the stale omission and add assertions. The full shared suite is not green on 0021 alone. After 0019, update the stale assertions and run the full integrated suite on the combined exact head before merge. No watch, merge, deployment or live app access in this task.
