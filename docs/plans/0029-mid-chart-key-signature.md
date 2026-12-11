# Plan 0029 — Mid-chart key signature changes

- **Spec:** [../specs/0029-mid-chart-key-signature.md](../specs/0029-mid-chart-key-signature.md)
- **Base:** `main` at `f42a229` or later (0027 Compact view merged)
- **Verification (whole item):** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, plus the browser and PDF proofs below

## Approach

1. **Schema.** Add `keySignature: z.string().optional()` to `MeasureSchema` (`src/lib/schema.ts:95`), next to `timeSignature` and documented the same way. Its values are the key names `KeySigPicker` uses. Nothing else in the schema changes.
2. **Effective key.** Add a pure helper, e.g. `effectiveKeyAt(chart, sectionIndex, measureIndex)` or a precomputed per-bar array. It walks the whole chart in order: start from `meta.key`, and each `measure.keySignature` replaces it from that bar onward. Unit-test it across section boundaries.
3. **Layout (Full and print).** Find where `engine.ts` handles the time-signature override (meter at around `engine.ts:163` and `:197`, opening clef width at `:250`, `lineShowsClef` at `:274`).
   - A bar whose key differs from the key in effect before it gets a mid-bar key signature width and a flag on `LayoutBar`.
   - Lines that open with the clef and key use the effective key.
   - Print widths follow the same path.
   - With no key changes, the output must be identical.
4. **Layout (Compact).** `src/lib/layout/compact.ts:98-153` already decides `opening`/`signatureWidth` per bar. Feed it the effective key, and mark a key-change bar for a signature the same way a time change is marked.
5. **Rendering.** `ClefKeySignature.tsx` already draws accidentals for a key. Reuse it for a key signature at the bar start. Add a cancellation-naturals variant for changes to C major or A minor. `BarGroup.tsx` passes the effective key, not `meta.key`, wherever it currently draws the line-opening signature.
6. **Editing.** `TimePanel.tsx` (bar time-signature override) gains **Key change…** and **Remove key change**, using the `KeySigPicker` key list. Store mutations go through the existing undoable measure-update path.
7. **Bar operations.** Make sure delete, insert, move and duplicate keep or drop `keySignature` as the spec says. Duplicating a bar copies the field, just as it copies `timeSignature`.
8. **Untouched.** `chordParser`, Nashville conversion, playback and voicings keep using `meta.key`. Don't route the effective key into them.

## Tasks

### T1 — Key signature changes (single task)
- **Depends on:** nothing (0027 merged)
- **Route:** implement (default), Codex
- **Owns:**
  - `src/lib/schema.ts` (the `MeasureSchema` field only)
  - `src/lib/layout/**`
  - a new `src/lib/keyRegions.ts` (or similar), plus tests
  - `src/lib/store.ts`: bar operations and the key-change actions only
  - `src/components/chord-chart/**`
  - `src/lib/pdfExport.ts`, only if print reads the key directly
  - fixtures and a browser check script under `scripts/`
  - additions to `scripts/layout-parity/`
- **Acceptance:** spec AC1–AC6
- **Verify:**
  - the whole-item command
  - the parity runner, with zero drift for charts without key changes
  - the AC1 fixture in Full at 390 and 1280 px, in Compact at 360 px, and in the PDF
  - an AC4 edit round trip in the browser
- **Notes:** follow how `timeSignature` overrides are handled throughout. They are the closest existing pattern.

## Merge order
T1

## Risks
- Line-opening signatures read `meta.key` in several places (`BarGroup.tsx:139-184, :344`, `compact.ts:98-101`). Missing one leaves the old key on later lines. AC2 catches this.
- 0025 (bracketed optional changes) also edits the schema, the engine and the renderer. It is sequenced after 0029.
