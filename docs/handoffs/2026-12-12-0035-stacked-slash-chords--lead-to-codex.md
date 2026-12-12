# Handoff: 0035 — Stacked slash chords (lead → codex)

- **Date:** 2026-12-12
- **Type:** quick (S/M). The operator approved it ("Go for stacked slash chords"), and this handoff is the brief.
- **Ledger:** 0035
- **Branch:** orch/0035-stacked-slash-chords · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff
- **Port:** 5550
- **Status:** open

## Goal

Slash chords (`C#7/D`, `C6/E`, `Bm7b5/F`) currently draw on one baseline, so they are wide and can run into the next chord. Draw them stacked, the way lead sheets do:

- the **upper chord** (root, quality and extensions) is raised
- the font's own **`/` glyph** sits between the two parts
- the **bass** is lowered
- the three parts are tucked together horizontally, using the slash's diagonal

Use **text only**: each part is a separately positioned SVG `<text>` or `<tspan>` run using x/dx and y/dy. Don't draw the slash as an SVG path. Compact already uses positioned text runs, including a `bass` role (`src/lib/chordCompact.ts:80-110`), so reuse that approach.

Read first: `CLAUDE.md` ("Pretext API Notes"), `docs/specs/0027-mobile-compact-view.md`, `docs/specs/0025-bracketed-optional-changes.md`, and the 0031, 0033 and 0034 lines in `docs/wip/LEDGER.md`.

## Lead decisions

- **Scope:** every chord that has a `bass` and doesn't have `bassOnly`, everywhere a chord symbol is drawn:
  - Full on screen (`src/components/chord-chart/ChordSymbol.tsx`)
  - print/PDF, which rasterises the same SVG, with its widths in `src/lib/layout/printWidths.ts`
  - Compact, in both Stock and Compact styles (`src/lib/chordCompact.ts`)
  - the optional-chord row (`src/lib/layout/optionalRow.ts`)
  - `bassOnly` chords (`/Bb` alone) don't change.
- **Geometry, as font-relative ratios rather than per-font pixels:**
  - Raise the upper part by about 0.15–0.2 em and lower the bass by about 0.15–0.2 em.
  - Overlap them horizontally as far as possible, provided the measured ink boxes of the upper part and the bass don't intersect at their shifted y positions.
  - The `/` may overlap both boxes. It is centred on the gap between them.
  - Tune the ratios on Petaluma first, then check Bravura and the Finale fonts.
- **Measuring:**
  - The layout width of a stacked chord comes from Pretext and ink measurement of the stacked shape, not the flat string. Full uses `chordWidths` in `src/lib/layout/engine.ts` (around lines 857–865). Keep one shared helper so screen, print and Compact agree.
  - The hit area and the edit input (`ChordInput`) still line up with the drawn chord.
- **Height:**
  - Stay inside the existing chord row where possible.
  - If the raised part would collide with the Nashville row above (display `both`) or the optional-chord row, reserve the extra height on that system only.
  - Never add width, and never scroll sideways (operator rule).
- **Target:** at least 20% narrower ink for `C#7/D`, `C6/E` and `Bm7b5/F` in Petaluma at the default size. Report the measured savings.

## Files you own

- `src/components/chord-chart/ChordSymbol.tsx`
- `src/lib/chordCompact.ts`, only the bass and slash run placement
- `src/lib/layout/engine.ts` and `src/lib/layout/cache.ts`, only chord-width measurement for slash chords
- `src/lib/layout/printWidths.ts`, only the slash-chord width
- `src/lib/layout/optionalRow.ts`, only the slash-chord shape
- a new shared helper, for example `src/lib/layout/slashChord.ts`, plus tests and a browser check
- your ack in this file and your return handoff `docs/handoffs/2026-12-12-0035-stacked-slash-chords--codex-to-lead.md`

**Don't touch** `src/components/chord-chart/useCompactLayout.ts`, `Toolbar.tsx`, `src/lib/store.ts` or `src/lib/layout/compact.ts`. They belong to 0034, which is in flight. If you need any of them, stop and say so.

## Acceptance criteria

- [ ] **Stacked rendering:** `C#7/D`, `C6/E`, `Bm7b5/F`, `G7(b9)/B` and `Ab/Eb` render stacked in Full, print and Compact (both styles), and in the optional row. The `/` is the font glyph, not a path. A DOM check confirms that no `<path>` was added for it.
- [ ] **Width saving:** ink width for the three named chords drops by at least 20% in Petaluma. Record the before and after numbers.
- [ ] **No collisions:**
  - On the April Showers import (A bar 2, `D7 C#7/D D7`) and the *Ain't Misbehavin'* fixture (`/home/shaun/aint-misbehavin.json`), no chord ink overlaps in Full at 390 px.
  - No raised part collides with the Nashville row (display `both`) or the optional row.
  - No ink sits outside the chart.
  - The assertion fails on the base and passes on the head.
- [ ] **Unchanged elsewhere:**
  - Chords without a bass, and `bassOnly` chords, render exactly as on `main`.
  - Parity cases with no slash chords match exactly. List any case that changes and say why.
  - Fixed-clock PDFs of charts with no slash chords are byte-identical to `main`.
- [ ] **Editing:** tap, the input position, keyboard navigation and the selection highlight on a stacked chord still line up within 2 px.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Also run the parity runner (`scripts/layout-parity/`) and the browser checks against a dev server started with `--host 0.0.0.0 --port 5550`.

## Receiver ack

I’ll stack the upper chord, slash glyph and bass in Full, print, both Compact styles and the optional row. I’ll share the geometry with the width measurements, check the two imports at 390 px, compare no-slash output with the dispatch base, and verify editing alignment. I’ll stay within the owned files and leave 0034’s files alone.
