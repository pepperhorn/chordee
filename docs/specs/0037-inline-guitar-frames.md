# 0037 — PVG-style guitar frames above each chord change

- **Status:** approved
- **Ledger:** 0037 · **Plan:** the dispatch handoff `docs/handoffs/2026-12-13-0037-inline-guitar-frames--lead-to-codex.md`
- **Author:** lead · **Date:** 2026-12-13
- **Builds on:** [0036 guitar frame strip](0036-guitar-frame-strip.md) and 0038 (borderless tiles, frame size slider, Standard/Hand-drawn style)

## Problem

0036 shows one frame per distinct chord in a strip above the chart. Piano/Vocal/Guitar (PVG) sheet music instead puts a small frame directly above every chord change, so a guitarist reads the shape at the point they play it. Players also often move a chord to a different shape partway through a song, e.g. G6 up the neck in the bridge.

## Decisions (human, 2026-12-13)

1. **Shapes per occurrence.** Each chord change can have its own shape.
2. **Full view and print get inline frames.** Compact keeps the strip only, so it can still fit 4 bars per line.
3. **Mode choice.** Frames become a four-way choice: Off / Strip / Above chords / Both.

## Goals

1. **Mode:** a per-chart frame mode, `off | strip | inline | both`, replaces the 0036 on/off toggle in settings.
   - A saved `enabled: true` migrates to `strip`, and `enabled: false` to `off`.
   - Charts saved by 0036 load unchanged.
2. **Inline frames:** when the mode is `inline` or `both`, Full view and print/PDF draw a mini frame above each displayed chord symbol, PVG style.
   - Inherited or repeated slots have no printed symbol, so they get no frame.
   - Optional-row chords (0025) get no frame either.
   - Compact always shows the strip for any mode other than `off`.
3. **Per occurrence, with a shared default.** The strip's selection for a chord (0036, keyed by harmony) stays its default shape.
   - Tapping an inline frame cycles that slot only and stores a per-slot override.
   - Tapping a strip frame changes the default, so every slot of that chord without an override follows it.
   - A slot showing an override is marked subtly (e.g. a dot), so players can tell.
   - There is a way to clear one slot's override, back to the default. Long-press or a context action are both fine; record which under Decisions.
4. **Playback follows the slot.** With guitar selected, auditioning a slot (listen mode, replay or a tap) plays that slot's displayed shape: its override, or else the default.
   - Replay cycling on a slot steps that slot's own override.
5. **0038 settings apply:** the frame size slider and the Standard/Hand-drawn style apply to inline frames too.
   - Inline frames are drawn at a smaller base size than strip frames, scaled by the same slider.
   - Choose the base size so a 4/4 bar with 2 changes still fits 4 bars per line in Full view at 1280 px. Record the base size and the evidence.

## Non-goals

- Inline frames in Compact.
- Frames on optional-row chords.
- Showing per-slot overrides in the strip. The strip always shows the default.
- Ukulele, capo, and other instruments.

## Layout behaviour

- **Frame band:** inline frames need a band of vertical space above the chord row.
  - Add the band only to systems with at least one inline frame, with its height taken from the frame size.
  - Lyrics, slashes and the optional row (0025) keep their current order below and around it. The optional row sits between the frame band and the chord row; if another order engraves better, record why.
- **Width:** each beat with a frame is at least as wide as its frame plus a small gap: `max(chord, lyric, minimum beat width, frame)`.
  - Two adjacent changes within a beat must not overlap.
  - Frames follow the 0033 order when a bar is too wide: wrap the lyric, use minimum widths, condense chords to no less than 0.75×, then scale the system uniformly.
  - **Never scroll** sideways, at any width.
- **No regression when frames don't draw:** with the mode `off` or `strip`, and in Compact, layout is unchanged. The 0028/0031 parity snapshots stay at zero drift, and the PDF is byte-identical to main.
- **Placement in the SVG:** the engine owns the frame band and frame positions, and the renderer places frames in the chart SVG at those coordinates, not as a DOM overlay.
  - Print and PDF must include the frames.
  - The 0036 PDF path already serialises svguitar SVGs, so reuse it. If svguitar can't render inside the chart SVG, nest its SVG output (`<svg>` inside `<g>`, or a cached markup string) rather than using `foreignObject`, which rasterises poorly.

## Data

- **Mode:** add `mode` to `meta.guitarFrames` and keep `enabled` readable for migration.
- **Overrides:** store them in `meta.guitarFrames.slotSelections: Record<slotId, { frets, baseFret }>`, the same shape identity as 0036.
  - When a slot is deleted, or its chord changes, drop its override.
- **Compatibility:** older builds must still load a chart with the new fields. Zod object parsing drops unknown keys, so confirm a 0036-era build ignores them, with a test using the 0036 schema shape.

## Acceptance criteria

- [ ] **AC1:** With the mode `off` or `strip`, and in Compact, there's zero layout parity drift and the PDF is byte-identical to main.
- [ ] **AC2:** Inline mode on April Showers (`scripts/fixtures/april-showers.ts`) puts one frame above each displayed chord symbol. Inherited slots and optional-row chords get none. Include screenshots at 390 and 1280 px in light and dark, plus Hand-drawn.
- [ ] **AC3:** With the 0038 slider at 1.0×, Full view at 1280 px keeps 4 bars per line for April Showers' A section. If it can't, report the bars per line and the base size, and why.
- [ ] **AC4:** Frames never overlap each other, chords, lyrics or the optional row, and there's no sideways scroll at 320, 390 and 1280 px with the slider at 0.6×, 1.0× and 1.6×. Measure with an automated collision check.
- [ ] **AC5:** Tapping an inline frame changes only that slot, and the override marker shows. Tapping the strip changes every slot without an override. Clearing an override returns the slot to the default. All of these are undoable.
- [ ] **AC6:** A guitar audition of slot X plays `positionToMidi` of X's displayed shape, both with and without an override. Replay steps that slot's override. Cover this with a unit test plus a sampler-level browser check.
- [ ] **AC7:** The migration works: a 0036 chart with `enabled: true` opens in Strip mode, and `enabled: false` opens in Off. Overrides survive save → reload. Deleting a slot, or changing its chord, drops its override.
- [ ] **AC8:** A PDF exported in inline and in both modes shows the frames above the chords with the displayed shapes. Attach the PDFs.
- [ ] **AC9:** Keyboard: Tab reaches the inline frames in order, and Enter or Space cycles them.
- [ ] **AC10:** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` pass.

## Open questions

None blocking.
