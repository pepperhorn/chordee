# 0031 — Bars per line: honour explicit counts, opinionated auto

- **Status:** approved
- **Ledger:** 0031 · **Plan:** [../plans/0031-bars-per-line.md](../plans/0031-bars-per-line.md)
- **Author:** lead · **Date:** 2026-12-11

## Problem

On a phone, Full view usually shows 2 bars per line, even when the user has chosen 3 or 4 in Properties. `breakIntoLines` (`src/lib/layout/engine.ts:282`) treats an explicit choice as a ceiling, not a request. It also has three rules that cut the count:
- every line in a section gets the same count, set by the widest group of neighbouring bars
- every line reserves the clef and key width, even lines that don't draw it
- bars are sized at full chord size

Compact's fallback packing has bugs of its own (S37), seen in operator screenshots of *Autumn Leaves*:
- an opening line holding one bar
- rows split 3/2/3
- two chords touching inside a bar

## Operator decision

"If a user explicitly chooses 3 or 4 bars per line in Full mode they should get that. Let auto be opinionated."

## Behaviour

### Explicit count (Full, screen)
- **Exact count:** when bars per line is set to N, every line has exactly N bars. The exceptions are a section's last line, which holds the remainder, and section starts, which still begin a new line.
- **Shrink to fit:** if N bars don't fit the container at their minimum widths, the chart is laid out at the width N bars need and the whole chart is scaled down uniformly to fit. The scale covers text, stave and glyphs, and it is the same for every line. Bars never overlap and nothing scrolls sideways.
- **Interaction:** selection, hit-testing, keyboard navigation and the positioned `ChordInput` keep working under the scale.

### Auto (Full, screen) — opinionated
- **Target:** aim for 4 bars per line. Fall back to 3, then 2, only when a bar can't fit at its minimum width. Never shrink text in auto.
- **Clef and key room:** reserve it only on lines that actually draw the clef or key (`lineShowsClef`).
- **Section rule:** drop "every line in a section gets the same count". Use balanced rows within each section instead, so no 1-bar line when more bars remain (2+2, not 3+1).

### Compact (S37)
Compact keeps its own target of 4 and ignores the bars-per-line setting. Its fallback must obey 0027:
- no 1-bar line while more bars remain in the section
- balanced rows
- the chord-to-chord ink gap within a bar is at least the 0027 minimum, so `Am7b5` and `D7` never touch
- fit is decided on measured ink, not estimates

### Also fix (S38, S39)
- On screen, a section header must align with its line's first barline when the line opens with a time signature, including in a changed key.
- A mid-line time-signature change must not overlap the previous bar's last slash.

### Print and PDF
Unchanged. `breakPrintLines` and its `allowScaling` behaviour are out of scope.

## Acceptance criteria

- [ ] AC1 — *Autumn Leaves* in Full at 390 px:
  - With bars per line set to 4, every A and B line has 4 bars (the remainder on the last line), with no overlap. A measured scale below 1 is applied.
  - The same with 3.
  - Tapping a chord on a scaled chart selects that chord, and the chord input opens over it.
- [ ] AC2 — The same chart in Full auto at 390 px:
  - It shows more bars per line than today's `main`, with no line of 1 bar while more bars remain in its section, and no text scaling.
  - At 1280 px it shows 4 per line, the same as today.
- [ ] AC3 — Compact at 360 px with Stock and with Compact symbols:
  - no 1-bar opening line
  - balanced fallback rows
  - every pair of chords inside a bar at least the 0027 ink gap apart, measured from the SVG
  - *A Fine Romance*'s first A section in Stock, which packs 3 + 4 + 1 on `main` after 0030, comes out balanced
- [ ] AC4 — Print and PDF: the parity runner's print cases show zero drift, and fixed-clock PDFs are byte-identical to `main`.
- [ ] AC5 — Full-screen parity cases: drift is expected for affected charts. The runner baseline is regenerated in its own commit, with a before/after table of line assignments for every changed fixture. Desktop widths (1280 px) on 4-bar fixtures are unchanged.

## Open questions

None.
