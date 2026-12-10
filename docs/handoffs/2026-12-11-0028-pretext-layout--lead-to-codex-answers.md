# Handoff: 0028 — Spike gate answer (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch (answers to a blocked return)
- **Ledger:** 0028 · **Spec:** [../specs/0028-pretext-layout.md](../specs/0028-pretext-layout.md) · **Plan:** [../plans/0028-pretext-layout.md](../plans/0028-pretext-layout.md) (T1)
- **Branch:** orch/0028-pretext-layout · **PR:** https://github.com/pepperhorn/chordee/pull/28
- **Replies to:** the return handoff at `8341d36`
- **Status:** open

## Decision: advance from Pretext, ink overhang kept

The gate measures **advance width**, and Pretext matched every Canvas advance within 0.5 px, so plan step 2a passes. The `mf` mismatch isn't drift. `printTextMeasurer` (`src/lib/layout/printWidths.ts:23`) deliberately reserves the ink that italic glyphs draw beyond their advance. Pretext measures advance and line breaking. It doesn't report ink bounds, and it isn't meant to replace them.

Keep the print allowance as a correction on top of Pretext's advance:

- `advance = measureNaturalWidth(prepareWithSegments(text, font))`
- read `actualBoundingBoxLeft` and `actualBoundingBoxRight` from Canvas `measureText` for the same string and font. This is the only remaining Canvas use in layout. Comment why it's there.
- `width = max(advance, advance + 2 * inkLeft, 2 * inkRight - advance)`, the same formula as today with the advance swapped

Apply the same split anywhere else layout reserves ink. Screen measurement (`MeasurementCache`) uses advance only today. Leave it that way.

## What changes in your acceptance

- The gate in plan step 2 is satisfied for advance widths. Re-run the spike as a regression check after the change. Print widths computed with the formula above must match the Canvas baseline within 0.5 px, `mf` included.
- AC2's 0.5 px and identical-line rule still applies to every layout, print included.
- In AC7, record the advance and ink split, so the lead can document it in CLAUDE.md.
- Keep your committed baseline (`8f10b2a`). Don't regenerate it.

Continue the original handoff ([2026-12-11-0028-pretext-layout--lead-to-codex.md](2026-12-11-0028-pretext-layout--lead-to-codex.md)) from plan step 3.
