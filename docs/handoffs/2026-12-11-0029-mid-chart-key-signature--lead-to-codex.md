# Handoff: 0029 — Mid-chart key signature changes (lead → codex)

- **Date:** 2026-12-11
- **Type:** dispatch
- **Ledger:** 0029 · **Spec:** [docs/specs/0029-mid-chart-key-signature.md](../specs/0029-mid-chart-key-signature.md) · **Plan:** [docs/plans/0029-mid-chart-key-signature.md](../plans/0029-mid-chart-key-signature.md) (task T1)
- **Branch:** orch/0029-mid-chart-key-signature · **Worktree:** created by T3
- **PR:** —
- **Base commit:** the commit that adds this handoff, on `main` after `f42a229`
- **Port (if running a server):** 5490
- **Status:** open

## Goal

Let a bar change the key signature. It is drawn at that bar in Full view, Compact view, print and PDF, and it carries forward across sections until the next change. Only the signature changes. Chord spelling, Nashville numbers and playback stay on `meta.key`.

## Context you need

- Read the spec and plan in full. The plan's Approach section is the design.
- The closest existing pattern is the per-bar `timeSignature` override (`MeasureSchema`, `engine.ts` meter handling, `compact.ts`, `TimePanel.tsx`). Mirror it.
- Layout runs through Pretext. See CLAUDE.md "Pretext API Notes".
- Compact view (0027, PR #29) was designed for this item: the signature at a bar is driven by "key or time changed here". Read `src/lib/layout/compact.ts`.

## Scope
- **In:** plan T1, Approach steps 1–8.
- **Out:**
  - region-aware chord spelling, Nashville, playback, Markdown export
  - transposition
  - 0025's optional chords
  - CLAUDE.md, spec and plan
- **Files you own:**
  - the files listed in the plan's T1 **Owns**
  - your ack in this file
  - your return handoff `docs/handoffs/2026-12-11-0029-mid-chart-key-signature--codex-to-lead.md`
- **Do not touch:**
  - `package.json` and its lock file
  - anything else in `src/lib/schema.ts` beyond the new optional field
  - `src/lib/chordParser.ts`, `src/lib/nashville.ts`, `src/lib/plugins/playback/**`

## Acceptance criteria
- [ ] Spec AC1–AC6, verbatim

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

- **Must not break (AC5):** charts without key changes lay out exactly as before.
  - Candidate: the `scripts/layout-parity/` runner shows zero drift against its baseline. Fixed-clock PDFs are byte-identical to `main` for the existing sample charts.
  - Broken case: temporarily make the effective-key helper return a different key for bar 1 of every chart. Show that the runner fails, then revert. Record the failing output.
  - Both results are required before merge.
- **AC1 and AC2:** an E♭ fixture with changes to A♭ at bar 9 and to C at bar 17, crossing a section boundary.
  - Screenshots in Full at 390 and 1280 px, with `clefDisplay` set to `start` and to `eachLine`.
  - A screenshot in Compact at 360 px.
  - The PDF.
  - Record which accidental glyphs were drawn at bars 9 and 17 and on each line opening.
- **AC3:** chord text and Nashville text from the SVG for bars 9–24, before and after the key changes, compared. Audition output unchanged, with the MIDI or note list compared.
- **AC4:** in the browser, add, change and remove a key change, and Undo and Redo each step. Then JSON export, re-import, and a read-only share reopen.
- **AC6:** unit tests, plus one browser check for deleting a bar.
- Dev server on port 5490 with `--host 0.0.0.0`.

## Known gotchas / decisions already made

- **Operator decision:** "just the key sig". Don't route the effective key into chord spelling, entry, Nashville or playback.
- **Cancellation naturals:** only when changing to a key with no accidentals (C or Am). Otherwise draw just the new signature.
- **Same key:** a key change to the key already in effect is stored but draws nothing.
- **Visibility:** `meta.showKeySignature === false` hides key changes as well.
- **Persistence:** the change carries across section boundaries. This differs from `timeSignature`, which is per section.
- **Duplicating a bar** copies `keySignature`.
- 0025 (bracketed optional changes) is queued after this and will also touch the schema and the engine. Keep your schema change to the one field.

## Open questions

None. If the spec conflicts with how 0026 or 0027 draw line openings, stop and report `blocked` with screenshots.

---
## Receiver ack

I will add an undoable bar-level key signature that carries across sections and renders in Full, Compact, print and PDF. Chord spelling, Nashville display and playback will continue to use the chart key. I will check the E♭ → A♭ → C fixture, the edit and persistence journey, and unchanged layout and PDFs against the baseline, including the deliberate parity failure. No open questions.

---
## Return
See `docs/handoffs/2026-12-11-0029-mid-chart-key-signature--codex-to-lead.md`.
