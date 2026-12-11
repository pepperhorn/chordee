# Handoff: 0027 — Mobile compact view (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch
- **Ledger:** 0027 · **Spec:** [docs/specs/0027-mobile-compact-view.md](../specs/0027-mobile-compact-view.md) · **Plan:** [docs/plans/0027-mobile-compact-view.md](../plans/0027-mobile-compact-view.md) (task T1)
- **Branch:** orch/0027-mobile-compact-view · **Worktree:** created by T3
- **PR:** —
- **Base commit:** b5a67d8 (or the commit that adds this handoff)
- **Port (if running a server):** 5470
- **Status:** open

## Goal

Add a read-only **Compact** view for reading charts on a gig: four bars per line where they fit, chord symbols about 1.6× larger, plain quarter slashes hidden, all other rhythm kept. A **Compact | Full** switch in the header bar returns to Full. Full view, print and PDF must not change.

## Context you need

- Read the spec and plan in full. The plan's Approach section is the design. Follow it.
- The mockup [docs/specs/assets/0027-compact-mockup.html](../specs/assets/0027-compact-mockup.html) is the operator-approved visual reference. Its `chordPieces()` (chord segment spacing and accidental stacking) and `drawRhythm()` (ink-extent sweep) show the arithmetic. Don't copy its code.
- Layout now runs through Pretext (0028, PR #28). Read CLAUDE.md "Pretext API Notes" for the real calls:
  - `MeasurementCache` and `measureRich` in `src/lib/layout/cache.ts`
  - `uniformBarsPerLine` and `barsFit` in `src/lib/layout/barPacking.ts`
  - the font gate in `src/lib/layout/fontReady.ts`
  - always `whiteSpace: "pre-wrap"`
- Long-note rhythm, rests and ties come from 0026 (PR #27, merged). Compact draws them. It doesn't re-implement them.
- Full-mode parity runners and their baseline are in `scripts/layout-parity/`.

## Scope
- **In:** plan T1, everything in the plan's Approach steps 1–7.
- **Out:**
  - any change to Full, print or PDF output
  - chart schema changes
  - a second line breaker outside `barPacking.ts`
  - CLAUDE.md, the spec and the plan (the lead edits these)
- **Files you own:** as the plan's T1 **Owns** lists:
  - `src/lib/layout/**`
  - the view-preference slice in `src/lib/store.ts`, plus its tests
  - new `src/lib/chordCompact.ts` (or similar), plus its tests
  - new `src/lib/useWakeLock.ts`
  - `src/components/chord-chart/**`
  - the app header component that holds the switch
  - the Compact fixtures
  - a new browser check script under `scripts/`, plus additions to `scripts/layout-parity/` for Compact cases
  - your ack in this file and your return handoff `docs/handoffs/2026-12-11-0027-mobile-compact-view--codex-to-lead.md`
- **Do not touch:**
  - `package.json` and its lock file (no new dependencies)
  - `src/lib/pdfExport.ts`, `src/lib/pdfPages.ts`
  - `src/lib/schema.ts`
  - everything else not listed above

## Acceptance criteria
- [ ] Spec AC1–AC12, verbatim from the spec

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

- **Must not break (AC1 Full half, AC7):** Full and print layout stay identical with Compact absent.
  - Candidate: the 0028 parity runner in `scripts/layout-parity/` passes against its committed baseline, with 0 changed line assignments and drift of 0.5 px or less. Also add an *A Fine Romance* Full snapshot recorded on the base before any engine change, in its own commit.
  - Broken case: temporarily make `computeLayout` apply one Compact spacing token when `compact` is absent. Show that the runner fails, then revert. Record the failing output.
  - Both results are required before merge.
- **AC1, AC2, AC4:** Compact layout tests in `src/lib/layout/`, plus browser screenshots at 360, 390 and 430 px portrait:
  - *A Fine Romance* in E♭ with a mid-chart key change
  - the long-chord bar set (`F♯ø7/C`, `B♭7(♯9♭13)`, a 4-chord bar) at 360 px, showing the fallback to fewer bars and no shrinking of the chord text
- **AC3:** the rhythm fixture at 360 px, with the measured clear space between glyphs and between stems and the chord row (each at least 4 px) recorded from the SVG.
- **AC5, AC6, AC8, AC10, AC11, AC12:** a new browser check script (`scripts/check-compact-view.mjs` or similar, with `--serve`), covering:
  - **AC5:** toggle, reload persistence, fresh profile opens in Full at 390 and 1280 px, chart JSON and undo stack unchanged
  - **AC6:** in Compact, dock and controls hidden, a tap selects nothing. Then Full → edit a chord → Compact: the edit shows and the view returns to the same bar
  - **AC8:** a read-only shared chart
  - **AC10:** lyrics hidden by default, the toggle shows them, the choice persists
  - **AC11:** Stock and Compact chord-symbol swap, with the gap between symbol and digit measured
  - **AC12:** wake lock stubbed as present, missing and rejecting
- **AC7:** export a PDF in Full and in Compact. The bytes are identical, or they differ only in timestamp metadata (state which).
- **AC9:** re-layout time when toggling a 64-bar chart, 4× CPU throttle in Chromium. Median of at least 10 runs, under 100 ms.
- Run `scripts/check-editor-browser.mjs --serve` (with `CHORDEE_BROWSER_MODULES` set inline) to confirm Full editing still works.
- For dev servers, use port 5470 with `--host 0.0.0.0`.
- **Unverifiable here:** real phones, Safari, physical Wake Lock. Say so in the return handoff.

## Known gotchas / decisions already made

**Operator decisions, final:**
- **Defaults:** Full by default everywhere, phones included. The switch goes in the header bar and is remembered per device. View preferences never go into the chart JSON or the undo history.
- **Rhythm, per system:**
  - If every slot is a plain quarter, the system has no slashes and no stave.
  - Otherwise the whole system shows its slash row, with plain quarters stemless.
  - Quarter hits with `slash.stem: true` keep their stem.
  - The marcato wedge counts as rhythm.
- **Clef and key:** first system only, and again at a key or time change.
- **Space:** tighter margins, never smaller chords. Fall back to 3 then 2 bars only on a measured fit failure, then balance the rest of the section (2+2, not 3+1).
- **Chord symbols:**
  - Default "Compact": `m` for minor (never `-`), jazz `°` `ø` `Δ` from the text SMuFL font.
  - `m` and jazz symbols sit close to the root (about 0.04 em).
  - Digits sit about 0.12 em from a letter or symbol.
  - A stacked accidental must never overlap a 6 or 7. Its ink clears the suffix ink by at least 2 px.
  - "Stock" shows the `formatChord` spelling at Compact size.
- **Lyrics:** hidden by default behind a Lyrics toggle.
- **Editing:** Compact is read-only. No dock, no selection, no bar actions, and nothing opens a `ChordInput`.
- **Wake Lock:** best effort in the PWA, failing silently.

**Pretext:**
- Measure segmented chords as a `measureRich` run, one `RichInlineItem` per segment (`break: "never"`, gaps as `extraWidth`). Use Canvas `actualBoundingBox*` only for ink bounds (the accidental lift and the rhythm sweep), the same split print already uses.
- Key the measurement cache by mode, size and chord style.
- Pretext loses kerning across segments. Measure segments, not one concatenated string, so the measured width matches what is drawn.

**Fonts:** keep Petaluma defaults and the user's `fontConfigContext` overrides. Chord style changes the formatting, not the font family.

## Open questions

None. If four bars can't be reached in *A Fine Romance* at 360 px without shrinking the chord text, or the spec conflicts with 0026's rhythm model, stop and report `blocked` with screenshots. Don't work around it.

---
## Receiver ack

I will add the opt-in, read-only Compact view through the existing layout and engraving pipeline. I will capture the Full baseline first and verify four bars at 360 px without shrinking chords. Full editing, chart data, print and PDF must stay unchanged. I will record candidate and broken-fixture parity, browser results and device limits in the return handoff. No open questions.

---
## Return
See `docs/handoffs/2026-12-11-0027-mobile-compact-view--codex-to-lead.md`.
