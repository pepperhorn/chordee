# 0034 — Compact size slider (auto-fit 4 bars per line)

- **Status:** approved
- **Ledger:** 0034 · **Plan:** in the [dispatch handoff](../handoffs/2026-12-12-0034-compact-size-slider--lead-to-codex.md)
- **Author:** lead · **Date:** 2026-12-12

## Problem

Compact view (0027) draws chords at a fixed 1.6× the Full chord size and never shrinks them (`src/components/chord-chart/useCompactLayout.ts:34`, `src/lib/layout/compact.ts:88`). On a phone about 410 CSS px wide, a chart with two chords in most bars (for example *Ain't Misbehavin'*) packs only 3 bars per line, sometimes 2. The operator wants Compact to aim for 4 bars per line by default, and to let the reader trade size for bars per line.

## Goals

- A size slider in Compact view that controls chord size. Bars per line follow from the size: larger means fewer bars per line, smaller means more.
- By default (Auto), pick the largest size that fits 4 bars per line on the current screen.
- The view never scrolls sideways (operator rule, 2026-12-12).

## Non-goals

- Full view sizing. It keeps its own zoom and bars-per-line controls (0031).
- Print/PDF sizing.
- Per-chart storage (the operator chose per device).

## User-visible behaviour

- **Control:** the Compact header (next to the chord style select) gets a size slider and an **Auto** reset. The label shows `Auto` or the current percentage of the base Compact size.
- **Auto (default):** the chart uses the largest uniform chord scale, between a floor of 0.6× and a cap of 1.0× of today's Compact size, at which every section packs 4 bars per line. A section with fewer than 4 bars packs them all on one line. If no scale down to the floor reaches 4, use the floor and let the existing balanced packing choose the rows.
  - Auto recomputes when the width changes, for example on rotation or resize.
  - One scale applies to the whole chart, so chord sizes are consistent.
- **Manual:** dragging the slider sets a fixed scale from 0.6× to 1.4× of the base size, in 0.05 steps. Packing then fits as many bars per line as the size allows, still using the 0027/0031 balanced rows.
- **Optional chords** (0025) follow the chord size, as they already do from `compact.chordSize`.
- **Persistence:** the setting (Auto or a manual value) is remembered per device with the other Compact UI preferences, and survives a reload.
- **No sideways scroll:** if a single bar is wider than the line at the chosen size, that bar's row scales down to fit (the same idea as 0033). Nothing scrolls sideways.

## Constraints

- **Measurement:** Pretext does all measuring and packing (CLAUDE.md "Pretext API Notes"). Auto may run the Compact layout several times (a binary search over scale). Keep it fast: measurement is cached per font string, so aim for under about 16 ms per width change on the Autumn Leaves and *Ain't Misbehavin'* fixtures. Check this and report it.
- **Default fixtures:** charts that already pack 4 at today's size, such as Autumn Leaves at 390 px, must look the same at the default, because the cap is 1.0×.
- **Other modes unchanged:** Full, print and the stored chart data don't change.

## Acceptance criteria

- [ ] **AC1, Auto:** *Ain't Misbehavin'* (fixture from `/home/shaun/aint-misbehavin.json`, to be copied into the repo's fixtures) at 390 and 412 px in Compact Stock and Compact default packs 4 bars per line in every 16- and 8-bar section, with no ink overlap. The assertion fails on `main` and passes on the head.
- [ ] **AC2, cap:** where `main` already packs 4 bars per line (Autumn Leaves at 412 px), Auto gives the same layout as `main` (parity). *Amended 2026-12-12:* the original wording assumed Autumn Leaves packs 4 at 390 px. It actually packs 3+3+2 on `main`, and reaching 4+4 there is exactly what this feature is for.
- [ ] **AC3, manual:** moving the slider larger reduces bars per line and smaller increases them. At 1.4× on 320 px, nothing scrolls sideways and no ink overlaps. Auto restores the auto-fit result.
- [ ] **AC4, persistence:** a reload keeps the setting.
- [ ] **AC5, accessibility:** the slider is keyboard and touch operable, has an accessible label and value text, and the reset button is reachable.
- [ ] **AC6, regressions:** verify, the parity runner and the Compact browser checks pass. Full and print are unchanged, and fixed-clock PDFs are byte-identical to `main`.

## Open questions

None. The default and the floor were decided by the operator on 2026-12-12: Auto-fit 4, floor 0.6×, per device.
