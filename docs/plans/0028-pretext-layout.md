# Plan 0028 — Route layout through Pretext

- **Spec:** [../specs/0028-pretext-layout.md](../specs/0028-pretext-layout.md)
- **Base:** `main` @ the commit recorded in the dispatch handoff
- **Verification (whole item):** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, plus the AC2 snapshot comparison and AC5/AC6 browser checks

## Approach

1. **Baseline first.** On the untouched base, add a test helper that runs `computeLayout` for every fixture and sample chart at 320, 390, 768 and 1280 px and in print mode. Serialise line assignment plus rounded positions into a committed baseline. This is the must-not-break oracle. Commit it before any engine change, so the diff shows the baseline was produced from base code.
2. **Spike gate.** Before replacing anything, test two assumptions in Chromium with Petaluma fonts loaded:
   - (a) `prepareWithSegments` + `measureNaturalWidth` widths match the current Canvas widths within 0.5 px for every chord, lyric and Nashville string in the fixtures
   - (b) a list of `RichInlineBox` items breaks only between boxes, and a box wider than `maxWidth` lands alone on its line
   If either fails, stop. Record the findings in the return handoff as `blocked`, because the plan's line-assignment guarantee may not hold.
3. **Measurement.** Bump to `@chenglou/pretext@^1.0.0`. Re-implement `MeasurementCache.measureText` with Pretext, keeping the same cache key and API. Add `measureRich(items)` on top of `prepareRichInline` + `measureRichInlineStats(prepared, Infinity).maxLineWidth`. Route `printWidths.ts` measurement through the same cache.
4. **Line breaking.** Replace the fit tests inside `breakIntoLines` and `breakPrintLines` with Pretext rich-inline walks over `RichInlineBox` bars. Represent `barGap` explicitly, either as box width or as separate gap boxes, whichever the spike shows Pretext treats correctly. Keep the existing policy logic as is: the ceiling, the section-uniform window rule, section breaks, print limits and allowScaling.
5. **Test environment.** If Vitest lacks canvas, inject an explicit measurement stub in test setup only. Document it in the return handoff.
6. **Perf and docs notes.** Measure AC6. List every Pretext call and any surprises for the lead's CLAUDE.md correction (AC7).

## Verification risks

- **Width drift.** Pretext's segment-sum widths could differ from a single Canvas `measureText` by sub-pixels, enough to flip a borderline line break. The spike (2a) and the AC2 baseline catch it. If a flip is genuinely more correct, report it as a proposed fix with before and after evidence. Don't silently re-baseline.
- **Box semantics.** It's unproven whether consecutive `RichInlineBox` items are break opportunities in 1.0.0. The spike (2b) decides this before the engine changes.

## Tasks

### T1 — Pretext measurement and line breaking (single task)
- **Depends on:** —
- **Route:** implement (default), Codex
- **Owns:** `package.json` and `package-lock.json` (the Pretext bump only); `src/lib/layout/**`; new layout test files and committed baselines under `src/lib/layout/`; Vitest setup for a measurement stub, if needed
- **May read:** anything. `node_modules/@chenglou/pretext/dist/*.d.ts` after install
- **Acceptance:** spec AC1–AC7
- **Verify:** the whole-item command; the AC2 snapshot test, also against a perturbed broken case; the AC5 browser audit with `CHORDEE_BROWSER_MODULES` set inline (see `scripts/check-editor-browser.md`); the AC6 timing before and after
- **Notes / gotchas:** Don't touch `src/lib/pdfPages.ts` or any renderer component. Don't edit CLAUDE.md, the lead does that after merge. 0026 (#27) is in review and also edits `src/lib/layout/engine.ts` and `types.ts` (slash ties and rhythm), but not line breaking or measurement. If it merges first, rebase onto it, regenerate the AC2 baseline from the new base commit in its own commit, and re-run AC2.

## Merge order
T1. Then 0027 is re-planned against the merged engine.

## Risks
- It's a dependency change, so it always needs the operator's merge approval (AGENTS.md §5a).
