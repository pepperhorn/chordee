# Handoff: 0033 — answers to the 0.75× block (lead → codex)

- **Date:** 2026-12-12
- **Type:** answers (amends the [dispatch](2026-12-11-0033-oversized-auto-bar--lead-to-codex.md))
- **Ledger:** 0033 · **PR:** [#35](https://github.com/pepperhorn/chordee/pull/35) · **Branch:** `orch/0033-oversized-auto-bar` (continue on it)
- **Responds to:** the return handoff at `e7e6669`, "Open decision for lead"
- **Port:** 5530

## Decision (operator, 2026-12-12)

**Scale that line.** When even the 0.75× floor can't fit the oversized Auto bar, scale that one system uniformly so it fits: chords, lyric, staff, slashes, barlines and signatures all together, with no horizontal-only squeeze.

The order for an oversized Auto bar's row on screen is now:

1. **Wrap the lyric** inside its beat with Pretext (from the dispatch).
2. **Distribute minimum widths** if they then fit (from the dispatch).
3. **Condense chords horizontally** to no less than 0.75× if that fits (from the dispatch).
4. **New: scale the line.** If step 3 can't fit, lay the row out at its 0.75×-floor natural width, then apply a uniform scale `s = barArea / requiredWidth` to that system only (about 0.89× for `dense-chords` at 320 px). The system's height scales by the same `s`, so the next system starts below it with no overlap. Other systems keep scale 1.

## Constraints

- **Never scroll (operator, 2026-12-12).** The chart must never scroll sideways, at any width or in any view. No `overflow-x` and no SVG wider than its container. That's why step 4 scales the line rather than letting it overflow.
- No horizontal overflow and no ink overlap, as in the dispatch AC.
- Keep a sane lower bound on `s`. If `s` would fall below 0.5, still render, but log it in your return handoff with the measurement. Don't block on it.
- Hit-testing and the absolutely positioned chord input must map through the line's scale, so tapping a chord in the scaled line edits that slot, and the input lines up with the chord within 2 px. Follow 0031's approach to scaled charts, and keep the input at 16 px or more computed (iOS).
- Explicit counts (0031 already scale the whole SVG), Compact, and print/PDF don't change. Parity for the non-oversized cases stays exact. Fixed-clock PDFs stay byte-identical to `main`.

## Files you own

The same as the dispatch, plus whatever chart renderer and hit-test files are needed to apply a per-system transform. That means `src/components/chord-chart/**` for the system group or transform, and the position-map and hit-test code under `src/lib/`. List every file you touched in your return handoff. Don't touch print/PDF code.

## Acceptance criteria (replace the dispatch's "Condensing floor" item)

- [ ] **Condense path:** on `dense-chords`, `dense-both` and `dense-nashville` at 390 px, the bar fits at 0.75× or wider, with no overlap and no scaling.
- [ ] **Scaled line:** at 320 px, the bar's system is uniformly scaled with no overlap and no overflow, and the next system or header doesn't overlap. The assertion fails on `main` and passes on your head.
- [ ] **Editing in the scaled line:** tapping each chord in the scaled line opens the input on that slot, aligned within 2 px, with a computed font of 16 px or more.
- [ ] **Unit test:** a unit test covers the scale computation, and another covers that step 3 is preferred over step 4 when it fits.
- [ ] **Nothing else moves:** parity, print and PDF are unchanged, as in the dispatch.

## Verify with

The same as the dispatch, plus the parity runner and the browser checks at 320 and 390.
