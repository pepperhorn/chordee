# Handoff: 0028 — Route layout through Pretext (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch
- **Ledger:** 0028 · **Spec:** [docs/specs/0028-pretext-layout.md](../specs/0028-pretext-layout.md) · **Plan:** [docs/plans/0028-pretext-layout.md](../plans/0028-pretext-layout.md) (task T1)
- **Branch:** orch/0028-pretext-layout · **Worktree:** created by T3
- **PR:** —
- **Base commit:** 455a01d
- **Port (if running a server):** 5480
- **Status:** open

## Goal

Make Pretext 1.0.0 measure all layout-engine text and drive screen and print line breaking, with no visible change. Line assignment must be identical and positions within 0.5 px of the base for every fixture. Add a `measureRich` entry point that compact view (0027) will use for multi-font chord segments.

## Context you need

- The spec and plan above. Read both fully.
- Current state:
  - `src/lib/layout/cache.ts:31` measures with Canvas `measureText` and has a TODO for Pretext.
  - `src/lib/layout/engine.ts:66` and `:668` call `measurementCache.measureText`.
  - `breakIntoLines` (`engine.ts:273`) and `breakPrintLines` (`engine.ts:241`) break lines with their own loops.
  - `src/lib/layout/printWidths.ts:20` uses Canvas directly.
- Pretext 1.0.0 API (checked from the published `.d.ts`):
  - root: `prepareWithSegments(text, font, options?)`, `measureNaturalWidth(prepared)`, `walkLineRanges`, `layoutNextLineRange`
  - `@chenglou/pretext/rich-inline`: `prepareRichInline(items: Array<RichInlineItem | RichInlineBox>, options?)`, `walkRichInlineLineRanges(prepared, maxWidth, onLine)`, `layoutNextRichInlineLineRange`, `measureRichInlineStats(prepared, maxWidth) → { lineCount, maxLineWidth }`
  - `RichInlineItem = { text, font, letterSpacing?, break?: 'normal' | 'never', extraWidth? }`
  - `RichInlineBox = { width }`
- Fonts: Petaluma family under `public/fonts/`. `src/lib/layout/fontReady.ts` gates measurement on font load.

## Scope
- **In:**
  - the Pretext bump
  - measurement through Pretext
  - `measureRich`
  - rich-inline line walks inside the two breakers, with the existing policies preserved
  - the baseline snapshot test
  - the timing proof
- **Out:**
  - compact view
  - any visual or policy change
  - `src/lib/pdfPages.ts`
  - renderer components
  - CLAUDE.md and the spec docs (the lead edits these)
- **Files you own:**
  - `package.json` and `package-lock.json` (the Pretext version only)
  - `src/lib/layout/**`
  - new tests and baselines under `src/lib/layout/`
  - Vitest setup (`vitest.config.*` or a setup file) for an explicit measurement stub, only if Vitest has no canvas
  - your ack in this file and your return handoff `docs/handoffs/2026-12-11-0028-pretext-layout--codex-to-lead.md`
- **Do not touch:** everything else

## Acceptance criteria
- [ ] Spec AC1–AC7, verbatim from the spec
- [ ] Plan step 1: the baseline is committed before any engine change
- [ ] Plan step 2: the spike gate result is recorded. If it fails, stop as `blocked` with findings.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

- **AC2, must not break:** the line assignment and positions of every fixture and sample chart at 320, 390, 768 and 1280 px and in print layout.
  - Baseline: generate it on the base commit (plan step 1) and commit it on its own.
  - Broken case: temporarily add +2 px to one chord's measured width and show that the snapshot test fails on line assignment or position. Record the failing assertion, then revert.
  - Candidate: the snapshot test passes on your head.
  - Both results are required before merge.
- **AC3 and AC4:** unit tests under `src/lib/layout/`.
- **AC5:** run `scripts/check-editor-browser.mjs --serve` (usage in `scripts/check-editor-browser.md`, with `CHORDEE_BROWSER_MODULES` set inline). It should cover:
  - editor load, chord select, edit and undo on a sample chart at 390 and 1280 px
  - PDF export of the sample charts, with the page count and line breaks compared to base
  - Use port 5480 for any dev server, with `--host 0.0.0.0`.
- **AC6:** a timing script or test for a 64-bar chart: full layout on base and on candidate (median of at least 20 runs), plus a resize re-layout cache-hit proof.

## Known gotchas / decisions already made

- GBrain `projects/chordee` describes Chordee as "Pretext-driven". That is wrong today, and the lead will correct it after merge.
- `^0.0.4` resolved exactly to 0.0.4, which had no `rich-inline`. Use `^1.0.0`.
- PR #27 (0026, long rhythm engraving) is in review and also edits `engine.ts` (`buildLayoutResult` hunks) and `types.ts`. If it lands on `main` before you finish:
  - rebase
  - regenerate the baseline from the new base in its own commit
  - re-run AC2
- A dependency change always needs the operator's merge approval. Open a draft PR. Don't expect auto-merge.

## Open questions

None. If the spike shows that consecutive `RichInlineBox` items are not break opportunities, or that widths drift past 0.5 px, stop and report `blocked`. Don't work around it.

---
## Receiver ack

I will commit the Canvas layout baseline before changing the engine, then test Pretext 1.0.0 against Chromium with the chart fonts loaded. If width parity or atomic box wrapping fails, I will stop and record the evidence. If both pass, I will preserve screen and print policy, add `measureRich`, and verify the candidate within the owned files. No open questions.

Round 2: I will keep the committed baseline and resume at step 3. The [lead answer](2026-12-11-0028-pretext-layout--lead-to-codex-answers.md) keeps Pretext advance separate from the existing print ink correction.

---
## Return
See `docs/handoffs/2026-12-11-0028-pretext-layout--codex-to-lead.md`.
