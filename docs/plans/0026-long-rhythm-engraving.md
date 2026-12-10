# 0026 — Engrave long rhythm notes, rests, and ties

[Spec](../specs/0026-long-rhythm-engraving.md)

## Approach

One rendering task. Resolve the legacy Half and Whole divisions into visible rhythmic spans alongside the existing authored durations, keeping the beat grid addressable. Select duration-specific note and rest shapes. Resolve tie endpoints after layout knows the positions of the surviving notes. Editor and PDF share the result.

## Verification risks

- The failing baseline was reproduced in the real score components. The supplied ending outputs four G6 slash marks, a fixed 20-unit tie arc, and three instances of the Unicode eighth-rest symbol. The focused regression must fail on those actual glyphs or endpoints before the candidate passes.
- Verify the distinction between a default placeholder covered by a note and explicit content. The imported half rest represents the third and fourth beats with rest markers on both. One half-rest glyph is valid there, but a chord, authored onset or other conflicting content must not vanish. Check a conflict fixture as well as the clean ending.
- Use the same tie fixture at one-bar and multi-bar widths, then compare the actual PDF. This task owns the integration across note layout, ties, and print. Preserve keyboard and pointer selection of covered positions.

## Task 0026

- **Depends on:** merged 0024 offbeat durations and 0022 PDF compositor.
- **Owns:** `src/lib/slashRhythm.ts`, `src/lib/layout/{engine,types}.ts`, `src/components/chord-chart/{ChartSVG,BarGroup,BeatSlotGroup,Slash}.tsx`, focused duration/rest/tie helpers and co-located tests, and a new `scripts/check-long-rhythm-render.mjs` with a synthetic fixture. May narrow changes to the PDF compositor only if needed to carry shared tie geometry through pagination, without changing unrelated page-fit behavior. Owns task acknowledgement and return handoff.
- **Acceptance:** every criterion in the spec. In scope are visible noteheads, duration coverage, rests, tie geometry, and regression evidence. Out of scope are changes to chart data/schema, editor controls, playback, other work items, dependencies, and the shared browser runner.
- **Verify:** Node 22.23.5 baseline and candidate, focused browser regression on import at 390px and a width that places both ending bars on one system, read-only and round-trip, actual downloaded PDF/PDF raster, and the unmodified shared browser suite. Keep both expected-negative and candidate-positive evidence. Run the standard verification before and after `orch-deslop`.
