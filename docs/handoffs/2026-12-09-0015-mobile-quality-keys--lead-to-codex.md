# Handoff: 0015 — Simplify and distinguish mobile chord quality keys (lead → Codex)

- **Date:** 2026-12-09 · **Type:** quick · **Ledger:** 0015
- **Branch:** `orch/0015-mobile-quality-keys` · **Worktree:** created by T3 · **Port:** 5350
- **Base commit:** `ff29d64e7aac29513e5c7c40ad5248af810de5ff` · **Status:** open

## Goal

The operator's phone shows Fm7 and a prominent “sus 7 unavailable” beside the accidental buttons. They asked to just grey out the unsupported key and give the six mobile quality/degree controls a different colour for visual definition. Use a quiet slate-blue surface for the quality row and a stronger slate-blue for selected states in light and dark. Keep the roots and accidentals in the red/neutral scheme and honour the existing high-contrast palette. GBrain: `projects/chordee` carries the 0014 builder and tap-only intent.

## Files you own

`src/components/chord-chart/TouchControls.tsx`, scoped styles in `src/styles/globals.css`, the focused assertions in `scripts/check-editor-browser.mjs`, and your ack/return handoffs. No chart builder rules, parser, store, sound, theme changes outside this surface, desktop compact keypad, preview redesign, production writes, or deployment.

## Acceptance criteria

- Unsupported qualities (e.g. sus on Fm7 or 9 on dim7) remain disabled, look neutral grey, and do not write, add history, or display an “unavailable” notice or visual tooltip. Keep accessible button names, pressed and disabled states. Remove the visible status noise, not the genuinely useful root-draft cue (e.g. D♭ → quality). Keep Undo position stable.
- **maj · min · sus · dim · 7 · 9** have visually distinct surfaces from the root and accidental keys in light and dark, including when pressed. Enable clear foreground contrast (at least 4.5:1 for enabled labels), non-colour pressed affordance and existing focus outlines. Preserve existing 44×44 touch targets and selected beat reach at 320px. Do not apply the palette to Extensions, chart notation, or desktop compact controls.

## Verify with

Node 22.23.5, plain `npm ci`, then `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`. Replace browser checks requiring a visible unavailable notice with checks of native disabled state and no visible notice. Replay the populated minor seventh example at 320×568 and 390×844, confirm muted disabled style and distinct root/quality surfaces in both light and dark, check focused selected states, and capture light/dark screenshots plus numeric text contrast or computed colours. On the pinned base the same chosen assertions fail for the visible sus warning and shared selected colour. Existing mobile-entry replay must still pass. Keep focused tests small and note the real-device limit. Run orch-deslop and reverify. Push only the feature branch, open/link a draft PR and return exact-head evidence. Do not watch, merge, or deploy.

## Receiver ack
