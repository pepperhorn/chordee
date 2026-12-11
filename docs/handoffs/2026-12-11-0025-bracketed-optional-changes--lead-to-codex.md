# Handoff: 0025 — Bracketed optional chord changes (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch
- **Ledger:** 0025 · **Spec:** [docs/specs/0025-bracketed-optional-changes.md](../specs/0025-bracketed-optional-changes.md) · **Plan:** [docs/plans/0025-bracketed-optional-changes.md](../plans/0025-bracketed-optional-changes.md) (T1)
- **Branch:** orch/0025-bracketed-optional-changes · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff (main after `8e45717`, with 0029, 0030 and 0031 merged)
- **Port (if running a server):** 5450
- **Status:** open

## Goal

Let a chart carry optional chord groups at explicit onsets, alongside the primary changes:
- each group has one pair of brackets, attached to its first and last optional chord
- groups are drawn in a subordinate row above the chords in Full, Compact, print and PDF
- they never change the primary chords, rhythm, playback or bars per line

## Context you need

- **Docs:** read the spec (including its "Compact view" and "Decisions" sections) and the plan in full.
- **Layout runs through Pretext:**
  - Measure optional chords with `measureRich`.
  - Use 0031's packer in `src/lib/layout/barPacking.ts` without changing it.
  - See CLAUDE.md "Pretext API Notes".
- **Neighbouring work already merged:**
  - **0029:** line openings use the effective key.
  - **0031:** Full can be scaled for explicit counts. Map optional-chord hit-testing through the same scale.
  - **0027/0030:** use the Compact formatter `src/lib/chordCompact.ts` (read only) for optional chords in Compact.

## Scope
- **In:** plan T1, Approach steps 1–6.
- **Out:**
  - Playback or audition of optional chords.
  - The inline lighter style (deferred).
  - Nested, overlapping or cross-section groups.
  - Edits to CLAUDE.md, the spec or the plan.
- **Files you own:** as the plan's T1 **Owns** lists, **except `src/components/chord-chart/DynamicInput.tsx`**, which quick item 0032 owns in parallel. Also:
  - your ack in this file
  - your return handoff `docs/handoffs/2026-12-11-0025-bracketed-optional-changes--codex-to-lead.md`
- **Do not touch:**
  - `package.json`
  - `src/lib/chordCompact.ts`
  - `src/lib/chordParser.ts`
  - `src/lib/plugins/playback/**`
  - `DynamicInput.tsx`
  - anything in `src/lib/schema.ts` beyond the one `BeatSlotSchema` field

## Acceptance criteria
- [ ] Spec AC1–AC4, verbatim
- [ ] Compact shows the groups and its bars per line are unchanged
- [ ] Nashville display and Markdown export follow the spec's Decisions

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

- **Must not break:** charts without optional chords.
  - Candidate: the `scripts/layout-parity/` runner shows zero drift in Full, Compact and print, and fixed-clock PDFs are byte-identical to `main`.
  - Broken case: temporarily give every chart one empty optional group and reserve its row height. Show that the runner fails, then revert.
  - Both results are required before merge.
- **AC1:** the *April Showers* fixture.
  - Screenshots in Full at 390 and 1280 px, Compact at 360 px, and the PDF.
  - Audition note or MIDI output compared before and after adding the group.
- **AC2:** the single-chord, adjacent-groups, cross-barline and wrapping cases.
  - The bracket attachment and the ink gap to the neighbouring symbols, measured from the SVG.
  - No bracket left alone on a line.
- **AC3:** a browser round trip.
  - Edit an endpoint and a slash bass, then Undo and Redo.
  - JSON export and re-import, then a read-only reopen.
- **AC4:**
  - Screen and PDF compared at a narrow layout and at 4 bars per line.
  - A monochrome check: the optional chords are distinguishable with colour removed.
- **Dev server:** port 5450 with `--host 0.0.0.0`.

## Known gotchas / decisions already made

- An optional-only slot has `chord: null`. Rhythm, slashes, Nashville primary text and playback must ignore `optional`.
- The optional row adds height only on systems that have optional chords. It never adds width, and it never changes bars per line.
- **Markdown:** `[opt: (F#dim Bm7b5/F)]` after the bar's primary chords, with beat positions.
- **Nashville:** number optional chords against `meta.key`.
- **Older builds** drop the field when they save. This is accepted.

## Open questions

None. If an optional chord can't be placed without widening its bar, stop and report `blocked` with screenshots.

---
## Receiver ack

Accepted at dispatch base `1f2f065`. I will keep optional chords on their own section-scoped timeline and row without changing primary playback, rhythm or bar packing. I will leave `DynamicInput.tsx`, playback, the Compact formatter and the primary parser untouched. I will verify the edited, read-only and exported chart, and prove parity for charts without optional groups against both the base and a deliberately broken fixture. No open questions.

---
## Return
See `docs/handoffs/2026-12-11-0025-bracketed-optional-changes--codex-to-lead.md`.
