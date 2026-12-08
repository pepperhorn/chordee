# Handoff: 0015 — Simplify and distinguish mobile chord quality keys (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0015
- **Branch:** `orch/0015-mobile-quality-keys` · **Worktree:** created by T3 · **Port:** 5350
- **Base commit:** `ff29d64e7aac29513e5c7c40ad5248af810de5ff` · **Status:** closed

**Revised scope:** the latest operator feedback adds compatible chord partials and one deduplicated Extensions & bass grid. The [spec](../specs/0015-mobile-quality-keys.md) and [plan](../plans/0015-mobile-quality-keys.md) supersede the palette-only scope below. The screenshot shows duplicate add2 and 6/9 entries between tensions and other chord types and their invalid stack on F9.

## Goal

The operator's phone shows Fm7 and a prominent “sus 7 unavailable” beside the accidental buttons. They asked to just grey out the unsupported key and give the six mobile quality/degree controls a different colour for visual definition. Use a quiet slate-blue surface for the quality row and a stronger slate-blue for selected states in light and dark. Keep the roots and accidentals in the red/neutral scheme and honour the existing high-contrast palette. GBrain: `projects/chordee` carries the 0014 builder and tap-only intent.

## Files you own

See the linked plan.

## Visual acceptance criteria (in addition to the spec)

- Unsupported qualities (e.g. sus on Fm7 or 9 on dim7) remain disabled, look neutral grey, and do not write, add history, or display an “unavailable” notice or visual tooltip. Keep accessible button names, pressed and disabled states. Remove the visible status noise, not the genuinely useful root-draft cue (e.g. D♭ → quality). Keep Undo position stable.
- **maj · min · sus · dim · 7 · 9** have visually distinct surfaces from the root and accidental keys in light and dark, including when pressed. Enable clear foreground contrast (at least 4.5:1 for enabled labels), non-colour pressed affordance and existing focus outlines. Preserve existing 44×44 touch targets and selected beat reach at 320px. Do not apply the palette to Extensions, chart notation, or desktop compact controls.

## Verify with

Node 22.23.5, plain `npm ci`, then `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`. Replace browser checks requiring a visible unavailable notice with checks of native disabled state and no visible notice. Replay the populated minor seventh example at 320×568 and 390×844, confirm muted disabled style and distinct root/quality surfaces in both light and dark, check focused selected states, and capture light/dark screenshots plus numeric text contrast or computed colours. On the pinned base the same chosen assertions fail for the visible sus warning and shared selected colour. Existing mobile-entry replay must still pass. Keep focused tests small and note the real-device limit. Run orch-deslop and reverify. Push only the feature branch, open/link a draft PR and return exact-head evidence. Do not watch, merge, or deploy.

## Receiver ack

Accepted the revised spec and plan at `f16bfd292fdc039e832c5e2112ad18dcc3e63911`. I will keep the tap-first editor, make the six primary keys distinct, remove unsupported hints, and consolidate advanced options. I will enforce compatible partials at mobile edit and submit boundaries, keeping old charts, desktop entry and shared chord services unchanged. I will record before/after local proof and send a draft PR for review. No open questions.

Review round accepted from `19bb365942b8bba0bdfae276be4fe743d82bb538`. I will keep keypad add2 across drafts and supported quality changes, including imported add2 quality, and retain selected styling on disabled keys. I will reproduce both blockers on `8854ec2a` and verify them on the existing draft PR branch.
