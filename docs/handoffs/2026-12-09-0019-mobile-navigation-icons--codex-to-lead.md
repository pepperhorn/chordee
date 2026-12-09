# Handoff — 0019 mobile beat navigation chevrons (Codex → lead)

- **Date** 2026-12-09 · **Type** return · **Ledger** 0019
- **Outcome** done · **Branch** `orch/0019-mobile-navigation-icons` · **Port** 5390
- **Dispatch** [0019 lead-to-Codex](2026-12-09-0019-mobile-navigation-icons--lead-to-codex.md) at `e01e69c041848d9065f88d657aa8f7caf040442a`
- **Acknowledgement** `f440ad3` · **Verified code** `729191ba253b6a0955d9c3a809c513108b3cbd16`

## Goal and scope

Replace the mobile dock’s filled Next button with a mirror of Previous in Chord, Rhythm, and Properties. The owned files are `MobileBar.tsx`, `MobileChordEntry.tsx`, the mobile beat-nav rules in `globals.css`, the three browser scripts named in the dispatch, and the two handoffs. No edits to desktop or other controls, chord-entry logic, ledger, or 0018 playback. The draft PR is linked from the T3 thread.

## Proof of done

- **Baseline reproduced.** The build from the acknowledged dispatch had no source, browser-script, or package changes from the pinned base `6883ae94880831be2847b5f66d20261d6daa3ed7`. In Chromium at 320×568 and 390×844, each populated mode showed a 44×44px transparent left chevron and a 64.625×44px dark, text-only Next. Local metrics and six captures are in `/tmp/chordee-0019-base.8xfXUE`.
- **Matching controls and focus passed.** At 320×568, 375×667, and 390×844, Chromium measured unobstructed 44×44px targets, mirrored 22px glyphs, matching strokes and transparent backgrounds in all three modes. The buttons are named Previous beat and Next beat and their SVGs are hidden from the accessibility tree. Chord tabs from Previous beat through Type chord to Next beat with visible keyboard focus on both arrows.
- **Editing and boundaries passed.** Next beat wrote C/E and advanced. Invalid text stayed in the field, showed an error, and left the selected beat and chord unchanged. The applicable final-beat button was named Apply chord, wrote Am7 in place, then became disabled Next beat. Enter still commits and retains field focus. Chord, Rhythm, and Properties navigated in both directions without focusing the text input or wrapping. Properties still returns to the underlying edit mode after changing selection. The read-only fixture allowed navigation without edits.
- **Checks passed.** Node 22.23.5, plain install, type check, 7 docs articles, PWA checks, and 187 Vitest tests. The standalone mobile-entry and full Chromium 156.0.8078.4 suites passed after orch-deslop. The second pass removed the repeated final-beat eligibility expression and reused the mode locators. `git diff --check` was clean.
- **Evidence.** Local proof is in `/tmp/chordee-0019-verified.vlqmOY`. See `node.log`, `mobile/mobile-entry-evidence.json`, `mobile/mobile-nav-*.png`, and `full/browser-evidence.json`.

## Verify with

```bash
node -v  # v22.23.5
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0015-runner/node_modules  # Playwright 1.64.1
CHORDEE_BROWSER_PORT=5391 CHORDEE_BROWSER_PROOF="$(mktemp -d)" node scripts/check-editor-browser.mjs --mobile-entry-only
CHORDEE_BROWSER_PORT=5390 CHORDEE_BROWSER_PROOF="$(mktemp -d)" node scripts/check-editor-browser.mjs
```

## Decisions and follow-ups

Kept the right Chord control as a native form submit and shared the existing Previous button styling. The final-beat change is an accessible label only. GBrain `projects/chordee` records the 0014 tap-first flow and opt-in keyboard behavior. No physical-phone keyboard or assistive technology tests, deployment, or live writes. No open implementation questions. Independent review and hosted CI remain with the lead.

## Closeout

Merged as `30406df`. Combined main passed 188 tests and the full browser suite. 0021 integration owns the historical Listen test locator update.
