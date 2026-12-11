# Plan 0027 — Mobile compact view

- **Spec:** [../specs/0027-mobile-compact-view.md](../specs/0027-mobile-compact-view.md)
- **Mockup:** [../specs/assets/0027-compact-mockup.html](../specs/assets/0027-compact-mockup.html). The operator approved it as a visual reference. It is not a pixel spec, and its code is not to be reused.
- **Base:** `main` at `0b3e462` or later: 0026 (#27, long-note rhythm) and 0028 (#28, Pretext layout) are both merged. Build on both.
- **Verification (whole item):** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, plus the browser and PDF proofs listed for each task

## Approach

Compact is a second set of options for the existing layout pipeline. It is not a separate renderer.

1. **View preferences.** Add a small, persisted per-device store slice: `viewMode: "full" | "compact"` (default `"full"`), `compactChordStyle: "compact" | "stock"` (default `"compact"`) and `compactLyrics: boolean` (default `false`). Keep it outside the chart document and the undo history, alongside the existing UI state in `src/lib/store.ts`. Wrap `localStorage` access in try/catch.
2. **Layout.** Extend `LayoutConfig` (`src/lib/layout/types.ts`) with `compact?: { chordStyle; lyrics }`. When it is absent, `computeLayout` (`src/lib/layout/engine.ts:647`) must produce output identical to today's. When it is present:
   - `measuresPerLine` targets 4, with equal bar widths. Fall back to 3, then 2, only when a bar cannot fit at the Compact chord size. Section starts still break the line.
   - Use tight spacing tokens (about 6 px page edge, 3 px bar padding, smaller system gaps). Chord size is about 1.6× full size and is never reduced to make bars fit.
   - Rhythm is decided per system. If every slot in a system is a plain quarter (no rest, articulation, tie, non-quarter duration, authored `stem`, or beam), the system gets no rhythm row and no stave. Otherwise every bar in the system lays out its full slash row, with plain quarters drawn stemless.
   - The clef, key and time signature stub appears on the first system and at key or time changes only (see `clefDisplay`). It is not drawn per line.
   - Rhythm row: beat-grid positions, then an ink-extent sweep (notehead, stem, flag, rest glyph) that keeps at least about 4 px between events. Rests are centred on their beat, and stems clear the chord row by at least 4 px. If the sweep overflows the bar, it triggers the same fewer-bars fallback as chord overflow. The mockup's `drawRhythm()` shows the sweep.
   - Lyrics are laid out only when `compact.lyrics` is true.
   - Chord measurement uses the Compact formatter (below) so widths match what is drawn. Measure through Pretext as 0028 wired it (see CLAUDE.md "Pretext API Notes"): segment advances via `MeasurementCache`, a whole segmented chord (root, accidental, suffix, bass in different fonts and sizes) via `measureRich` with each segment as a `RichInlineItem` (`extraWidth` for the computed gaps, `break: "never"`). Ink bounds for the accidental lift still come from Canvas `actualBoundingBox*`, the same split print uses.
   - Bar fit and the 4→3→2 fallback go through `barPacking.ts` (`uniformBarsPerLine` / `barsFit`). Extend it with a Compact ceiling and the balancing rule; don't add a second line breaker.
   - After a fallback to fewer bars, balance the rest of the section rather than leaving an orphan bar. Key the measurement cache by mode, size and chord style.
3. **Chord formatting.** Add a pure function, e.g. `formatChordCompact(chord)` in `src/lib/`. It returns segments (root, accidental, stacked quality/extension, bass) with `m` for minor and jazz symbols (`°` `ø` `Δ`) from the text SMuFL font. Each segment carries its offset, computed from measured advance width and ink bounds: root-to-suffix about 0.04 em, a digit to a letter or symbol about 0.12 em, and the accidental lifted until it clears the suffix's ink by at least 2 px. The mockup's `chordPieces()` shows the arithmetic. Under `chordStyle: "stock"` it returns the `formatChord` string, at Compact size. Unit-test both.
4. **Rendering.** Compact-aware branches in the chart components draw the segmented chord, stemless plain-quarter slashes, and the rhythm row only where the layout supplies one. Add `chart--compact` and `*-compact` class hooks. In Compact, editing is disabled: no selection handles, no mobile entry dock, no bar actions, and taps do nothing.
5. **Chrome.** Put a labelled **Compact | Full** segmented switch in the app header bar. Add Compact settings for **Chord symbols: Compact | Stock** and **Lyrics** (the latter only when the chart has lyrics). Anchor scroll to the bar at the top of the viewport when switching.
6. **Wake lock.** Add a `useWakeLock(active)` hook. When Compact is shown and the document is visible, call `navigator.wakeLock?.request("screen")`. Request it again on `visibilitychange` and release it on exit. If the API is missing or rejects, swallow the error silently.
7. **PDF and print** never read the view preferences. Export continues to use the `print` layout path.

## Verification risks

- **Full-mode regression.** This is the main risk, because the engine changes are shared. Before any Compact work, record Full `LayoutResult` snapshots for the existing fixtures plus *A Fine Romance*. They must stay identical (AC1).
- **Four bars at 360 px.** If long altered chords (`F♯ø7/C`, `B♭7(♯9♭13)`) cannot fit at about 1.6×, the fallback to fewer bars must trigger. The text must not shrink. Prove this with AC4 at 360 px before polishing anything else.
- **Wake Lock** cannot be proven on a physical phone in CI. Stub `navigator.wakeLock` in Chromium for AC12, and record physical-device behaviour as unverified.

## Tasks

### T1 — Compact view (single task)
- **Depends on:** 0026 and 0028 merged (done)
- **Route:** implement (default), Codex
- **Owns:** `src/lib/layout/**`; `src/lib/store.ts` (view-preference slice only) with its tests; new `src/lib/chordCompact.ts` (or similar) with its tests; new `src/lib/useWakeLock.ts`; `src/components/chord-chart/**` (Compact branches, header switch, settings); the app header component where the switch lives; Compact fixtures (*A Fine Romance*, a rhythm-heavy bar set, a long-chord bar set) and a browser check script under `scripts/`
- **May read:** anything
- **Acceptance:** spec AC1–AC12
- **Verify:** the whole-item command, then the browser proof at 360, 390 and 430 px portrait: Compact vs Full screenshots, the AC3 rhythm bar, AC4 long chords, the AC6 edit round trip, AC10 lyrics, AC11 chord-style swap, the AC12 stubbed wake lock, and an AC7 PDF byte comparison in both modes. Measure AC9 timing with 4× CPU throttle.
- **Notes / gotchas:**
  - Don't put view preferences into `ChordChartSchema` or the undo stack.
  - Plain-quarter detection must match the schema: `SlashSchema` defaults (`articulation: "none"`, `tied`, `rest`, `stem`, optional `duration`), plus beat division and beam membership.
  - Quarter hits with `slash.stem: true` keep their stem and articulation.
  - Hit-testing and `ChordInput` positioning use the position map. Compact disables editing, so check that nothing in Compact can open an input.
  - Keep Petaluma defaults and any user font overrides from `fontConfigContext`. The chord style changes formatting, not the font family.

## Merge order
T1

## Risks
- Full-mode parity: reuse 0028's parity runner (`scripts/layout-parity/`) and its baseline for AC1 rather than inventing a new snapshot format.
- Larger chord text may expose measurement drift between Pretext and SVG rendering for the stacked segments. Measure the segments themselves, not the concatenated string.
