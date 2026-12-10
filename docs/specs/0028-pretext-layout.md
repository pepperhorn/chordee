# 0028 — Route layout through Pretext

- **Status:** approved
- **Ledger:** 0028 · **Plan:** [../plans/0028-pretext-layout.md](../plans/0028-pretext-layout.md)
- **Author:** lead · **Date:** 2026-12-11

## Problem

Chordee v2 was rebuilt so that [Pretext](https://github.com/chenglou/pretext) would control text measurement and line breaking (see `CHORDCHARTS-PRETEXT-SPEC.md` and CLAUDE.md). It was never wired in. The initial commit `3b50fb5` (2026-04-08) shipped a Canvas `measureText` fallback with a TODO to swap in Pretext (`src/lib/layout/cache.ts:31`). That TODO is still there. Screen lines break in the engine's own loop (`breakIntoLines`, `src/lib/layout/engine.ts:273`), and print lines in `breakPrintLines` (`engine.ts:241`). Print widths are measured with Canvas in `src/lib/layout/printWidths.ts:20`.

`package.json` pins `@chenglou/pretext` `^0.0.4`, which resolves to 0.0.4. That version has no `rich-inline` export. Pretext 1.0.0 (published 2026-10-14) exports `prepareWithSegments` and `measureNaturalWidth` from the root and `prepareRichInline`, `walkRichInlineLineRanges`, `layoutNextRichInlineLineRange` and `measureRichInlineStats` from `./rich-inline`. It has no runtime dependencies.

Compact view (0027) splits each chord into segments in mixed fonts (root, accidental, stacked suffix) and needs fit-driven line breaking. It should be built on the intended engine, not the stopgap.

## Goals

- Upgrade to `@chenglou/pretext` 1.0.0.
- Measure all layout-engine text through Pretext: `MeasurementCache` (`cache.ts`, which serves `engine.ts:66` and `engine.ts:668`) and print widths (`printWidths.ts`).
- Provide a rich measurement entry point for multi-font text, `measureRich(items)`, backed by `prepareRichInline` and `measureRichInlineStats`. Current chords use it as a single item. 0027 will pass segments.
- Break screen and print lines with Pretext's rich-inline walker, treating each bar as an atomic `RichInlineBox`. The existing policies stay on top:
  - the screen bars-per-line ceiling and section-uniform window rule in `breakIntoLines`
  - the print limit and fit rule in `breakPrintLines`
- Make the docs match the code. CLAUDE.md's "Pretext API Notes" and the architecture text must describe what is actually called. The lead updates them after merge from the implementer's notes.

## Non-goals

- Compact view (0027).
- Any change to layout policy, spacing, justification, fonts or visual output.
- `src/lib/pdfPages.ts`, which measures rendered SVG text while composing the PDF. That is export composition, not layout. Note any follow-up.
- Removing the Canvas code path from the codebase, beyond what the test environment needs (see Constraints).

## User-visible behaviour

None. Charts, the editor, print and PDF look and behave exactly as they do now. Anything different must be a documented fix that the lead and operator approve. It is not an accepted side effect.

## Constraints

- **Must not break:** for every chart fixture and sample chart, at 320, 390, 768 and 1280 px container widths and in print layout:
  - line assignment (which bars share each line) is identical to `main`
  - every position in `LayoutResult` is within 0.5 px of `main`

  Record the baseline on the base commit before changing code.
- Pretext measures with canvas internally. The browser path must use Pretext with no silent Canvas fallback. If the Vitest environment has no canvas, the test setup may inject a measurement stub explicitly. That stub must never ship to the browser bundle.
- The layout engine stays DOM-free apart from what Pretext needs to measure. Fonts must be loaded (`fontReady.ts`) before the first measurement. Keep the existing cache invalidation when fonts load.
- Performance: a full layout of a 64-bar chart must not get more than 20% slower than `main` in Chromium. Container-resize re-layout must not re-measure unchanged strings.
- Pin the dependency as `^1.0.0` and update `package-lock.json`. No other dependency changes.

## Acceptance criteria

- [ ] AC1 — `npm ls @chenglou/pretext` shows 1.0.0, and the browser bundle imports Pretext from `cache.ts` (or a successor module) and from the line-breaking code.
- [ ] AC2 — A layout snapshot test covers every fixture and sample chart at the four widths plus print. Line assignment is identical to the base commit, and position deltas are ≤ 0.5 px. The broken-base check: the same test, run against a deliberately perturbed width (for example +2 px on one chord), fails.
- [ ] AC3 — A unit test feeds `measureRich` two items in different fonts with `break: "never"`. The result equals the sum of the items' `measureNaturalWidth` within 0.5 px, and it never wraps at `maxWidth: Infinity`.
- [ ] AC4 — A unit test feeds a section of `RichInlineBox` bars to the line walker. Breaks fall only between bars, a bar wider than the line gets its own line rather than splitting, and the section-uniform bars-per-line rule matches the old `breakIntoLines` output on the same inputs.
- [ ] AC5 — In Chromium with the editor's browser audit (`scripts/check-editor-browser.mjs`), the editor renders, selects, edits and undoes, and PDF export produces the same page count and line breaks as `main` for the sample charts.
- [ ] AC6 — Layout timing for a 64-bar chart is no more than 20% slower than `main`. Record before and after numbers. A resize does not re-measure strings (proved by a cache-hit counter or spy).
- [ ] AC7 — The return handoff lists the exact Pretext calls used and any API surprises, so the lead can correct CLAUDE.md and the spec references.

## Open questions

None.
