# 0025 — Bracketed optional chord changes

- **Status:** approved
- **Ledger:** 0025 · **Plan:** not started
- **Author:** lead · **Date:** 2026-12-10

## Problem

Lead sheets can give a short alternate progression without replacing the standard changes. For example, the supplied *April Showers* chart brackets two optional chords under a bar whose main changes are `G6` and `F7`. A single chord per rhythmic position cannot represent both readings. Typing brackets into each chord name also obscures which chords belong to the same option.

## Goals

- Write a group of one or more optional chords at explicit beats or subdivisions, independently of the primary changes.
- Show one bracket pair around each group. The opening bracket belongs to the first optional chord and the closing bracket belongs to the last.
- Make the alternate reading easy to distinguish in the editor and in print without relying on colour alone.

## Non-goals

- PDF recognition or automatic reharmonization.
- Choosing between alternate groups in playback, or changing the default playback, rhythm slashes or Nashville reading of the primary changes.
- Nested, overlapping or cross-section optional groups in the first release.

## User-visible behaviour

- An editor can start an optional group at a rhythmic position, add adjoining optional chords at their own onsets, and end the group after the last one. The first and last positions may be the same for a one-chord option. The opening and closing markers are group boundaries, not part of the chord text or separate beats.
- Optional chords use the same spelling rules as primary chords, including slash basses and altered extensions. Editing or removing an optional chord leaves the primary chord and rhythm at that position intact. Each deliberate group edit is undoable.
- Default presentation is a separate row above the standard changes, aligned to the same beat grid. Use a lighter treatment if it remains readable. If an inline lighter style is offered, it must retain the brackets and fall back to the separate row rather than collide with primary symbols.
- Place `(` against the first and `)` against the last optional symbol. Measure their spacing with the rendered chord glyphs, including stacked alterations and slash basses. If the group wraps across a system or page, its opening and closing brackets stay with their original endpoints. The continuation must still read as part of the same alternative.
- Reopening a saved chart or importing its JSON restores the optional group with its original order, boundaries, chord spellings and rhythmic positions. Read-only charts display the groups without enabling edits.

## Constraints

- A primary and optional chord must be allowed at exactly the same onset. An optional-only change must not introduce a primary attack, rest or chord symbol.
- Resizing, changing layout fonts and exporting a PDF must preserve bracket attachment and legibility. The optional row must leave room for rehearsal marks, instructions and other notation.
- Old charts remain unchanged. The implementation plan must specify how to handle edited meters or deleted group endpoints, and how older editors that cannot preserve optional groups are handled.

## Acceptance criteria

- [ ] In an *April Showers* fixture, keep primary `G6` at beat 1 and `F7` at beat 3, with an optional `(F#dim Bm7b5/F)` group at beats 3 and 4. Beat 3 displays both chords at the same onset, beat 4 does not add a primary chord, and primary audition is unchanged.
- [ ] Verify a single-chord group, two adjacent groups, a group that crosses a barline, and a group that wraps on a narrow viewport or in a PDF. In every case, the brackets hug the first and last optional symbols without clipping or wrapping onto a line by themselves.
- [ ] After editing an endpoint or a slash bass, verify Undo/Redo, JSON export and re-import, and a read-only reopen. The optional data survives, and the primary chords, timing and slashes are unchanged.
- [ ] Compare the on-screen chart and exported PDF at a narrow layout and at four bars per system. Optional chords are visibly subordinate, readable in monochrome, and distinguishable without relying on colour.

## Compact view

Compact view (0027) is for reading on a gig, so it shows optional groups too. They sit in the optional row above the chords at Compact chord formatting and the same subordinate treatment. The optional row adds height, never width. It must not force Compact to fall back to fewer bars per line.

## Decisions (resolved 2026-12-11)

- **First release:** the above-staff row only. The inline lighter style is deferred.
- **Nashville:** in Nashville-only display, the optional group is drawn in the same optional row as Nashville numbers, inside the same brackets. Number it against `meta.key`, consistent with 0029, where key changes don't affect Nashville.
- **Markdown export:** the group is written after the bar's primary chords as `[opt: (F#dim Bm7b5/F)]` with its beat positions. It must never be inlined as primary chords.
- **Older editors:** the field is optional. An older build drops it when it saves, and that is accepted.
- **Edited meters and deleted endpoints:** shortening a bar's meter drops optional chords past the new end. Deleting an endpoint chord moves the boundary to the next or previous optional chord in the group. Deleting the last one removes the group.

## Open questions

None.
