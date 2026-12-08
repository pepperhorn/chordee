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
