# Handoff: 0034 — Compact size slider (lead → codex)

- **Date:** 2026-12-12
- **Type:** normal (the spec is approved, and the plan is below)
- **Ledger:** 0034 · **Spec:** [docs/specs/0034-compact-size-slider.md](../specs/0034-compact-size-slider.md)
- **Branch:** orch/0034-compact-size-slider · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff
- **Port:** 5540
- **Status:** open

## Goal

Implement the spec: a Compact size slider with an Auto default that fits 4 bars per line. Read the spec, CLAUDE.md ("Pretext API Notes"), `docs/specs/0027-mobile-compact-view.md`, and the 0031 and 0033 notes in `docs/wip/LEDGER.md`.

## Plan

1. **State:** add a Compact size preference to the UI store next to `compactChordStyle` and `compactLyrics`, persisted the same way they are. It's `"auto"` or a number (scale 0.6–1.4). Default `"auto"`.
2. **Layout:** in `useCompactLayout.ts`, apply the scale to `compact.chordSize`. For `"auto"`, binary-search the largest scale in [0.6, 1.0] at which `computeLayout` gives 4 bars on every line of each section that has 4 or more bars. A section with fewer than 4 bars needs them all on one line. Measurement is cached, so keep the search to about 6 iterations, and memoise on width, chart and fonts. If 4 is never reached, use 0.6.
3. **Single-bar overflow:** if one bar is wider than the line at the chosen scale, scale that row down to fit, mirroring 0033, so nothing scrolls sideways.
4. **UI:** add a slider and an Auto reset in the Compact header (`Toolbar.tsx` near the Stock select, around line 491). Add contextual class names (`compact-size-slider`, `btn-compact-size-auto`). The label shows `Auto` or a percentage. It must work by keyboard and touch, with an aria label and value text.
5. **Fixture:** copy `/home/shaun/aint-misbehavin.json` into the repo's fixtures and use it in a browser check for AC1 and AC3.
6. **Tests:**
   - unit tests for the scale search, covering the cap, the floor, and sections shorter than 4 bars
   - a browser check at 320, 390 and 412 px
   - parity for Autumn Leaves at Auto (AC2)

## Files you own

- `src/components/chord-chart/useCompactLayout.ts`
- `src/components/chord-chart/Toolbar.tsx`, the Compact header controls only
- the store UI slice in `src/lib/store.ts`, the Compact preference only
- `src/lib/layout/compact.ts`, only for the single-bar row scale
- new tests and fixtures, plus a `scripts/check-compact-size.mjs` or an addition to `scripts/check-compact-view.mjs`
- your ack in this file and your return handoff `docs/handoffs/2026-12-12-0034-compact-size-slider--codex-to-lead.md`

If you need anything else, stop and say so in your return handoff.

## Acceptance criteria

These are AC1–AC6 in the spec. For each one, record the evidence and the pass/fail comparison against the base.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Also run the parity runner (`scripts/layout-parity/`) and the Compact browser checks against a dev server started with `--host 0.0.0.0 --port 5540`.

## Receiver ack

I’ll add a per-device Compact size control with a 60–140% manual range and an Auto default that aims for four bars per line. Oversized single bars will fit their own rows. I’ll keep the changes within the owned files and verify the supplied chart at phone widths, Autumn Leaves parity, persistence, keyboard and touch operation, and Full and PDF parity. No open questions.
