# Handoff: 0019 — Match mobile beat navigation chevrons (lead → Codex)

- **Date:** 2026-12-09 · **Type:** quick · **Ledger:** 0019
- **Branch:** `orch/0019-mobile-navigation-icons` · **Worktree:** T3 · **Port:** 5390
- **Base:** `6883ae94880831be2847b5f66d20261d6daa3ed7` · **Status:** closed

## Goal

The left control is a chevron while the right is a filled text “Next” button in both mobile rows. The operator wants a matching left/right icon pair. Use mirrored Lucide chevrons of the same size, spacing, styling and 44px touch targets in Chord, Rhythm and Properties. GBrain: `projects/chordee`, 0014 tap-first flow.

## Files you own

`MobileChordEntry.tsx` and `MobileBar.tsx` under `src/components/chord-chart`, mobile nav rules in `src/styles/globals.css`, focused locator/visual checks in `scripts/check-editor-browser.mjs`, `scripts/check-mobile-partials.mjs`, and `scripts/check-mobile-partials-extended.mjs`, plus your handoffs. Do not touch independent 0018 playback work or change desktop, icons in other controls, or chord editing logic.

## Acceptance and verify

- Right and left are visibly matching chevrons, no black “Next” block. Equal hit targets and preserved focus/disabled semantics at 320 and 390px. Screen reader names Previous beat and Next beat; when the final chord can be applied without advancing, use an appropriate label such as Apply chord. The decorative glyph should not be exposed as a name.
- The right control still submits valid chord input before advancing, leaves invalid text in place, never wraps, and does not summon the phone keyboard on arrow taps. Previous and both arrows in Rhythm/Properties still navigate as before. No new mode or shortcut.
- Node 22.23.5 plain `npm ci`, `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, and existing mobile-entry/full local browser suite. Confirm the visual mismatch on the pinned base and matching icons / functionality on the candidate. Scope changes to the nav, test only what changed, run orch-deslop, reverify, push only feature branch and open/link a draft PR. No watch, merge, or deploy.

## Receiver ack

I’ll match the mobile Previous and Next chevrons in Chord, Rhythm, and Properties while keeping the Chord arrow a form submit and preserving focus, validation, and chart-boundary behavior. I’ll capture the baseline and candidate browser evidence at 320px and 390px, rerun the documented checks after orch-deslop, and return a draft PR. This task excludes 0018, desktop changes, merge, and deployment. No open questions.
