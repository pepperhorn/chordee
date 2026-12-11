# Handoff: 0032 — [quick] Dynamic input iOS focus zoom (lead → codex)

- **Date:** 2026-12-11
- **Type:** quick
- **Ledger:** 0032 (from suggestion S41)
- **Branch:** orch/0032-dynamic-input-ios-zoom · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff
- **Port (if running a server):** 5520
- **Status:** open

## Goal

The dynamic-marking input in `src/components/chord-chart/DynamicInput.tsx` renders at 12 px, so iOS Safari zooms the page when it gets focus ([0031 r2](https://github.com/pepperhorn/chordee/pull/32#pullrequestreview-6295002982)). Keep its computed font-size at 16 px or more while it still visually matches the dynamic glyph it edits.

0031 solved the same problem for `ChordInput` (a 16 px input with a CSS transform scale). Read `ChordInput.tsx` (read only) and mirror that approach.

## Files you own

- `src/components/chord-chart/DynamicInput.tsx`
- a browser assertion, either in a new `scripts/check-dynamic-input.mjs` or appended to an existing check script you don't otherwise change
- your ack in this file and your return handoff `docs/handoffs/2026-12-11-0032-dynamic-input-ios-zoom--codex-to-lead.md`

Don't touch anything else. 0025 is in flight in `src/lib/layout/**` and in the other `src/components/chord-chart/**` files.

## Acceptance criteria

- [ ] In Chromium with a mobile viewport (390 px, touch), focusing the dynamic input gives a computed font-size of 16 px or more. The assertion fails on the base and passes on your head.
- [ ] The input's visible text box stays aligned with the dynamic marking it edits (within 2 px), at scale 1 and on a 0031 fixed-count scaled chart.
- [ ] Typing, Enter to commit and Escape to cancel behave as before.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

## Receiver ack

I’ll keep the focused dynamic input at a computed 16 px or larger while matching the SVG marking at natural and fixed-count scales. I’ll prove the font-size regression on the dispatch base and verify alignment and keyboard editing on the candidate. Scope is DynamicInput, one browser check, and the two handoffs. No open questions.
