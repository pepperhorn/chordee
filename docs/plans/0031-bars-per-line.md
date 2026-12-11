# Plan 0031 — Bars per line

- **Spec:** [../specs/0031-bars-per-line.md](../specs/0031-bars-per-line.md)
- **Base:** `main` after 0029 (owns `src/lib/layout/**` now) and 0030 (owns `src/lib/chordCompact.ts`) merge
- **Verification (whole item):** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, plus the proofs below

## Approach

**Pretext is the point.** The operator chose Pretext so that layout could be flexible like this. Every fit, row and scale decision goes through Pretext's rich-inline API, with bars as atomic `RichInlineBox` items:
- `layoutNextRichInlineLineRange` / `walkRichInlineLineRanges` for rows
- `measureRichInlineStats` for a row's required width (and so the explicit-count scale)

No hand-rolled width sums or greedy loops outside `barPacking.ts`. See CLAUDE.md "Pretext API Notes".

1. **Explicit count.** In `breakIntoLines`, when `measuresPerLine` is a number, chunk each section into lines of exactly N bars. Compute a chart scale: `min(1, available / requiredWidth)` over all lines, where `requiredWidth` is the sum of the bars' minimum widths, gaps and the clef or key width on lines that draw it. Expose it on `LayoutResult` (e.g. `scale`).
   - Lay out positions at the unscaled width `containerWidth / scale`.
   - Apply the scale once, at the SVG root (viewBox or transform), in `ChartContainer`/`ChartSVG`.
   - Map hit-testing and the `ChordInput` position through the same scale.
2. **Auto.**
   - Target 4. Reserve clef and key width per line through `lineShowsClef`.
   - Replace the same-count-per-section rule with the balanced packer, extending `packCompactBars` in `barPacking.ts` into a generic balanced packer that takes a `fits(row)` predicate.
   - Fit uses Pretext through `barsFit`, as now.
3. **Compact (S37).** Use the same balanced packer. Within-bar chord spacing in `src/lib/layout/compact.ts` enforces the 0027 ink gap between consecutive chord shapes, and a bar that can't meet it fails `fits`, which triggers the fallback.
4. **Print untouched.** `breakPrintLines` and `pdfPages.ts` stay as they are.

## Tasks

### T1 — single task
- **Depends on:** 0029 and 0030 merged
- **Route:** implement (default), Codex
- **Owns:**
  - `src/lib/layout/**`
  - `src/components/chord-chart/**` (scale application, hit-testing, input positioning)
  - `src/lib/useChartLayout.ts`
  - `scripts/layout-parity/**` (baseline regeneration in its own commit)
  - fixtures and a browser check script under `scripts/`
- **Acceptance:** spec AC1–AC5
- **Verify:**
  - the whole-item command
  - parity: print cases zero drift, and the Full-screen baseline regenerated with a diff table
  - browser proof at 390 and 1280 px (Full, explicit 3, explicit 4, auto) and at 360 px (Compact, Stock and Compact symbols)
  - the AC1 tap-to-edit check on a scaled chart

## Risks
- **The scale under editing** is the riskiest part. If the hit-test or input mapping is off, tapping selects the wrong chord. AC1 covers this.
- **Screen baseline churn** is intended. The handoff must show the change is limited to the line-assignment differences the spec allows.
