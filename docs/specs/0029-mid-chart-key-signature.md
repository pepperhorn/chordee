# 0029 — Mid-chart key signature changes

- **Status:** approved
- **Ledger:** 0029 · **Plan:** [../plans/0029-mid-chart-key-signature.md](../plans/0029-mid-chart-key-signature.md)
- **Author:** lead · **Date:** 2026-12-11

## Problem

A chart stores one key, `meta.key` (`src/lib/schema.ts:185`). Real charts modulate. Examples are a bridge up a minor third, or a last chorus up a half step. Chordee can't show the new key signature at the bar where the change happens. The parser drops any ad hoc key field. 0027 (Compact view) stopped on this ([return handoff at a8d1788](https://github.com/pepperhorn/chordee/blob/a8d1788dd97361b4d22f86f9ae075911736b46eb/docs/handoffs/2026-12-11-0027-mobile-compact-view--codex-to-lead.md)). Compact was built to accept a key change at a bar once the data exists.

## Operator decision

"Just the key sig". A key change changes **only the key signature drawn on the staff**:
- Chord spelling, chord entry, Nashville numbers and Nashville display still use `meta.key`.
- Playback, voicings and Markdown export are unchanged.

## Goals

- **Data:** an editor can mark a bar as a key change to any key the key picker offers. The new signature is drawn at that bar in Full view, Compact view, print and PDF.
- **Persistence:** a key change carries forward, across section boundaries, until the next key change or the end of the chart.
- **Lines after the change:** clef and key at the start of a line (`clefDisplay` `section` or `eachLine`, and Compact's opening system) show the key in effect at that bar, not `meta.key`.
- **Compatibility:** old charts are unchanged. A chart with no key change lays out exactly as it does today.

## Non-goals

- Changing chord spelling, Nashville numbering or playback by region.
- Automatic key detection.
- Transposition. Chordee has none today.

## User-visible behaviour

- **Editing:** from the bar's actions (next to the existing time-signature override in `TimePanel`), the editor can choose **Key change…** with the same key list as `KeySigPicker`, or **Remove key change**. Each action is a single undoable step.
- **Drawing at the change:**
  - The new signature is drawn at the start of the bar, after any barline or repeat sign and before a time signature.
  - When the new key has no accidentals (C major or A minor), draw naturals that cancel the old signature.
  - Otherwise draw only the new signature, with no cancellation naturals. That is the lead-sheet convention.
  - A key change at the first bar of a line is drawn once, in the clef and key position.
- **Same key:** a key change to a key with the same signature as the key in effect (the same key, or its relative major or minor) is allowed and saved, but draws nothing.
- **Visibility:** when `meta.showKeySignature` is false, key changes are not drawn either.
- **Save and load:** JSON export and import and a read-only shared chart keep key changes.

## Constraints

- The new field must be optional and must default to absent. Charts without it must parse and lay out exactly as they do today (parity runner, zero drift).
- Bar widths must account for the extra signature width, measured in the same way as the opening signature. Pretext handles line breaking (CLAUDE.md "Pretext API Notes").
- Deleting the bar that holds a key change removes the key change. Inserting or moving bars keeps each key change on its bar.

## Acceptance criteria

- [ ] AC1 — A chart in E♭ with a key change to A♭ at bar 9 and to C at bar 17 draws one flat added at bar 9, then cancelling naturals at bar 17. This holds in Full at 390 and 1280 px, in Compact at 360 px, and in the exported PDF.
- [ ] AC2 — With `clefDisplay` set to `section` or `eachLine`, every line after bar 9 opens with the A♭ signature, and every line after bar 17 opens with no accidentals. A key change carried over a section boundary stays in effect.
- [ ] AC3 — Chord symbols, Nashville display and audition on bars 9–24 are identical before and after adding the key changes.
- [ ] AC4 — Add, change and remove a key change. Each is one Undo and Redo step. JSON export and re-import, and a read-only share, keep the key changes.
- [ ] AC5 — Charts without key changes: the Full and print parity runner (`scripts/layout-parity/`) reports zero drift, and PDFs are byte-identical to `main`.
- [ ] AC6 — A key change to the same key draws nothing. With `showKeySignature` off, nothing is drawn. Deleting a bar with a key change removes the key change.

## Open questions

None.
