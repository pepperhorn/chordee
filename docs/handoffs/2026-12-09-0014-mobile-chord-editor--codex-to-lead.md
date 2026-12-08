# Handoff: 0014 — Mobile chord entry and builder (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Ledger:** 0014
- **Docs:** [Spec](../specs/0014-mobile-chord-editor.md) · [Plan](../plans/0014-mobile-chord-editor.md) · [Dispatch and acknowledgement](2026-12-09-0014-mobile-chord-editor--lead-to-codex.md)
- **Branch:** `orch/0014-mobile-chord-editor` · **Port:** 5340 · **Status:** closed
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-71a2c415-ed5ec8d1059388b2`
- **Revised dispatch:** `9ebba074b60b105cb8fa2f984ea68784d68f4006` · **Verified code:** `9f77402139d6b8776de29396d1bc3361c631e4e3`
- **Broken baseline:** `152179dc9420e7a2aeb9663c7fcee35f2bdb5234`

## Goal and scope

Integrate the mobile editor in the real Chordee app. The dock adds explicit Type chord and Next, a six-key chord builder, a shared Extensions & bass disclosure, and a Chord/Rhythm/Properties selector. Only the owned editor components, mobile styles, builder helper and tests, browser runner and guide, and the two handoffs changed. No parser, store, schema, dependency, desktop toolbar, audio, infrastructure, or live data changes.

## Return

- **Outcome:** done for local implementation and verification. Draft PR against `main`. Hosted checks and independent review belong to the lead.
- **AC1 — pass.** Touch Chromium at DPR 2 typed `C/E` and tapped Next at 320×568, 375×667, and 390×844. The target SVG showed `C/E`, the next slot was selected, the exported original slot stored `{ root: "C", quality: "maj", bass: "E" }` with the original articulation, and one Undo restored `C`. Invalid text left the slot, chord, and history unchanged. Enter kept input focus through `C/E`, `D♭m7`, `F7♭9`, and `A♯`. The final entry committed without wrapping. Nashville input wrote `4m7` and the builder changed it to `4m9` without storing an absolute chord.
- **AC2 — pass.** At all three phone sizes, the seven roots, three Petaluma accidentals, Undo and all six builder keys passed hit testing before and after Next, with zero keypad scroll, no horizontal overflow, and no input focus from score selection or Next. At 320px the tightest root was 44×44 CSS px and the 9 key was 51.5×44. The 70px score hit area ran from y=162 to y=232, inside the score and tappable both before and after Next. The builder replay covered dominant, major, minor, diminished and suspended transitions, pressed states, visible unavailable states, no-op taps and one-step Undo.
- **AC3 — pass.** The same disclosure held add9, m7♭5, every other non-builder quality, direct tensions and slash bass. Keypad bass wrote and removed `C/E`. Inherited bass used the shared bass-walk spelling `/Ab` and stored `bassOnly: true`. Direct ♭9 and ♯9 combined to `b9#9` and toggled apart. Choosing no5 removed ♭5 and choosing ♯5 removed no5. Export after a family edit retained `["b9#9", "#5"]`, `Gb` bass and the slot articulation. Collapsed summary showed applied modifiers. Both mobile and compact retained loaded Petaluma glyphs U+E261, U+E262 and U+E260.
- **AC4 — pass.** Navigating untouched blank, written, inherited and N.C. entries made no edit. Closing, changing mode, score selection and importing a new chart with the same slot IDs discarded drafts. A read-only share fixture disabled text, bass and keys, kept Undo disabled and exported unchanged sections after Next. Rest and Lyrics saved through Rhythm and Properties without changing the chord. The original short-phone menu, compact desktop presets, desktop chart entry, offline PDF and HTTP New Chart checks passed.
- **Broken baseline — reproduced.** The same presence assertion failed on a real build of the pinned baseline after selecting an enabled beat of Autumn Leaves at 390×844. It found zero Type chord fields and zero Slash bass controls. Both were present on the candidate.
- **Decisions:** A plain major triad has no explicit seventh family. Adding 7 makes a dominant seventh, then maj or min sets the family. The stored quality drives the pressed states. Supported Nashville builder edits update an existing Nashville chord in place. The score scroller reveals the selected hit area when the mobile dock resizes it. Typed drafts are tied to the selection and chart snapshots, with no write on blur.
- **GBrain:** Read `projects/chordee` for the earlier root-edit and Petaluma changes. No implementer write-back.
- **Follow-ups:** Check the native keyboard and physical touch on a phone. Local Chromium proof does not establish either. No merge or deployment performed.

## Verify with

Use Node 22.23.5 and [the optional browser runner setup](../../scripts/check-editor-browser.md).

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_PORT=5340 node scripts/check-editor-browser.mjs
```

Astro check, docs, PWA artifact check and all 118 tests passed. The full Chromium suite passed after orch-deslop removed duplicate mobile chord toasts and unused compact styling branches. Local evidence is at `/tmp/chordee-0014-final-proof/browser-evidence.json`, with screenshots and exported fixture JSON alongside it. The baseline receipt is `/tmp/chordee-0014-baseline-proof/mobile-entry-evidence.json`.

## Review fix round

- [Blocking exact-head review of `ece2e6c8`](https://github.com/pepperhorn/chordee/pull/16#pullrequestreview-6249525222) · [Fix dispatch at `b10013e8`](https://github.com/pepperhorn/chordee/blob/b10013e8d869523cf41916c8ca8ce976a9426f85/docs/handoffs/2026-12-09-0014-mobile-chord-editor-review-fixes--lead-to-codex.md).
- **Reviewed baseline:** rebuilt `ece2e6c8c353b454f4b46d79b9219ec4a0bcb0b0` with Node 22.23.5 and a clean install. Both focused assertions failed as expected at 320×568, DPR 2, in Chromium 156. The score and field stayed at `/E` even after the JSON had D minor seventh over E with `bassOnly: true`. The number-only slot showed `4m7` but had no pressed keys and a disabled 9 key. The old draft path added `Gm` without changing the stale number.
- **Bass-walk fix:** a real mobile root, quality, or tension edit exposes the full chord and keeps its bass. The score and field agreed through `/E → C7/E → Cm7/E → Dm7/E`. JSON retained the E bass and other slot fields. Undo stepped back through both intermediate chords and the original `/E` with `bassOnly: true`. Repeated root, accidental and quality taps added no history. Changing the bass note alone kept the flag. Adding ♭9 retained the carried ♯11. At 1280×800 the compact desktop root, preset and extension edits still preserved the original bass-only flag.
- **Number-only fix:** after typing `4m7` in Nashville and changing to Chords, min and 7 were pressed and 9 was enabled. Pressing 9 updated the field, score and JSON to `4m9` with `chord: null`. Switching back to Nashville still showed `4m9`, and slash bass was disabled for the numeric slot. A dual-representation fixture edited its absolute chord in Chords and its number in Nashville, preserving the alternative record each time.
- **Scope:** TouchControls and the browser runner/guide, plus acknowledgement and return notes. Typed entry, the shared store/parser, compact behavior, and the review's two non-blocking suggestions were left unchanged.
- **Verified code:** `ca23e1cbcbceae985db63efdeb3462b90a102ba3` (the final commit adds only this handoff). Orch-deslop removed a redundant bass availability check and simplified the chord write.
- **Verification:** type check, docs build, PWA check, 118 tests, both focused cases, and the full six-viewport suite passed after orch-deslop. The full receipt is `/tmp/chordee-0014-review-final-proof/browser-evidence.json` under `mobileReview`. The reviewed-head comparison is `/tmp/chordee-0014-review-baseline-proof/mobile-review-evidence.json`. See the [runner guide](../../scripts/check-editor-browser.md) for both focused commands. Native phone keyboard and physical touch remain unverified.
