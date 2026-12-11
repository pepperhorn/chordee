# Handoff: 0031 — Bars per line (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch
- **Ledger:** 0031 · **Spec:** [docs/specs/0031-bars-per-line.md](../specs/0031-bars-per-line.md) · **Plan:** [docs/plans/0031-bars-per-line.md](../plans/0031-bars-per-line.md) (T1)
- **Branch:** orch/0031-bars-per-line · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff (main after `78fbe2c`, with 0029 and 0030 merged)
- **Port (if running a server):** 5510
- **Status:** open

## Goal

Implement three things, with print unchanged:
- In Full view, an explicit bars-per-line choice gives exactly that many bars per line, and the chart shrinks uniformly when they don't fit.
- Auto targets 4 bars per line, reserves clef width only on lines that draw it, and balances rows.
- Compact's fallback packing is fixed, and the S38/S39 layout fixes are made.

## Context you need

- Read the spec and plan in full. **Pretext is the point:** the operator chose Pretext for exactly this flexibility. Make every row, fit and scale decision through Pretext rich-inline (`layoutNextRichInlineLineRange` / `walkRichInlineLineRanges` / `measureRichInlineStats`) in `src/lib/layout/barPacking.ts`, with bars as `RichInlineBox`. Don't add hand-rolled width sums or greedy loops. See CLAUDE.md "Pretext API Notes".
- Current Full line breaker: `breakIntoLines` in `src/lib/layout/engine.ts`. Compact packer: `packCompactBars` in `barPacking.ts`, with fit in `src/lib/layout/compact.ts`.
- 0029 (mid-chart key signatures) has just merged. Line openings now use the effective key, so clef and key widths vary per line. Use the real per-line opening width.
- Measured inputs from 0030 ([return handoff](https://github.com/pepperhorn/chordee/blob/b466f66fa5e1c006e2f315bfa1fd8b411186b7c2/docs/handoffs/2026-12-11-0030-compact-digit-gap--codex-to-lead.md)). At 360 px:
  - *Autumn Leaves* packs 3+3+2 in Compact, and 2+3+2+1 / 3+2+3 in Stock.
  - *A Fine Romance* Stock packs 3+4+1.
  - `Bbmaj7 Ebmaj7` needs 127.5 px of ink.

## Scope
- **In:** plan T1, plus spec sections S37, S38 and S39.
- **Out:**
  - print line breaking (`breakPrintLines`) and `src/lib/pdfPages.ts`
  - chord formatting (`src/lib/chordCompact.ts`)
  - schema changes
  - CLAUDE.md, the spec and the plan
- **Files you own:**
  - `src/lib/layout/**`
  - `src/components/chord-chart/**`
  - `src/lib/useChartLayout.ts`
  - `scripts/layout-parity/**`
  - fixtures and a browser check script under `scripts/`
  - your ack in this file and your return handoff `docs/handoffs/2026-12-11-0031-bars-per-line--codex-to-lead.md`
- **Do not touch:** everything else, including `package.json`

## Acceptance criteria
- [ ] Spec AC1–AC5, verbatim, plus the S38/S39 behaviours in the spec's "Also fix" section

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

- **Must not break (AC4): print and PDF.**
  - Candidate: the parity runner's print cases show zero drift, and fixed-clock PDFs are byte-identical to `main`.
  - Broken case: temporarily route `breakPrintLines` through the new auto packer. Show that the print parity cases fail, then revert. Record both results. Both are required before merge.
- **Intended change (AC5): Full screen.**
  - Regenerate the screen baseline in its own commit, with a before/after line-assignment table for every changed fixture.
  - 4-bar fixtures at 1280 px must not change.
- **AC1:** *Autumn Leaves* Full at 390 px, with bars per line set to 3 and to 4.
  - Screenshots, plus the scale value.
  - Tap three different chords on the scaled chart and record that the selected chord and the `ChordInput` position match.
- **AC2:** Full auto at 390 and 1280 px. Record a per-line bar count table against `main`.
- **AC3:** Compact at 360 px, with Stock and with Compact symbols, on *Autumn Leaves* and *A Fine Romance*.
  - Row counts.
  - The minimum chord-to-chord ink gap inside a bar, measured from the SVG.
- **S38 and S39:** one SVG assertion each, failing on `main` and passing on your head.
- Dev server on port 5510 with `--host 0.0.0.0`.

## Known gotchas / decisions already made

- **Operator decisions:**
  - An explicit count is honoured exactly in Full on screen.
  - Auto is opinionated: target 4, never shrink text.
  - Compact ignores the bars-per-line setting.
- **Balanced rows:** no 1-bar line while more bars remain in the section (2+2, not 3+1).
- **Scale:** apply it once, at the SVG root. Map hit-testing and the `ChordInput` position through the same scale.

## Open questions

None. If balancing and the "exact N" rule conflict for a section's remainder, the remainder line holds whatever is left (spec). If anything else conflicts, stop and report `blocked`.

---
## Receiver ack

I will honour exact Full counts through uniform screen scaling, use Pretext to fit balanced Full Auto and Compact rows, and fix the screen header and meter spacing. Print and PDF stay unchanged. I will record browser measurements and the deliberate print failure, and commit the screen baseline separately. No open questions.

---
## Return
See `docs/handoffs/2026-12-11-0031-bars-per-line--codex-to-lead.md`.
