# 0036 — Guitar frame strip with tap-to-cycle voicings

- **Status:** approved
- **Ledger:** 0036 · **Plan:** the dispatch handoff `docs/handoffs/2026-12-12-0036-guitar-frame-strip--lead-to-codex.md`
- **Author:** lead · **Date:** 2026-12-12

## Problem

Guitarists reading a chordee chart have no shapes to go on, and guitar playback picks its own voicing, which may not be the shape they play. chordl now has mini guitar frames (chordl 0058, `GuitarChord size="mini"`), so chordee can show them.

## Goals

1. A per-chart option to show guitar frames. It is off by default.
2. When it's on, show a strip of mini frames above the first section, one per distinct chord in first-seen order, songbook style.
3. Tapping or clicking a frame (or pressing Enter or Space on it) cycles to that chord's next shape and wraps after the last. Every occurrence of that chord follows the choice.
4. Guitar playback plays the exact notes of the displayed frame.
5. The chosen shapes save with the chart.

## Non-goals

- Frames above each chord inside the bars. The human wants that as a second, user-pickable option later; it is ledger item 0037 and needs its own spec.
- Ukulele or other instruments, capo control, and experience-level filtering. The chordl props exist but aren't exposed here.
- Editing shapes (chordl's FrettedEditor).
- Piano playback changes.

## User-visible behaviour

- **Toggle.** A "Guitar frames" switch sits with the chart's display options and saves with the chart. Off: the chart is unchanged.
- **Strip.** There is one mini frame per distinct sounding chord. Two chords are the same when their root, quality, bass and sorted extensions match: the same key listen mode uses in `useListenMode.ts` `selectedHarmony`.
  - Nashville slots resolve through `nashvilleToChord` with `meta.key`, as playback already does.
  - `noChord` slots, empty slots, inherited repeats and optional-group chords (0025) all count. A chord is listed once, at its first appearance.
  - The strip wraps onto more rows. Per the operator rule, it never scrolls sideways at any width.
- **No shape.** If chordl's lookup returns no shape for a chord (it never invents one), show the chord name over a muted "no shape" placeholder at the same size. The placeholder can't be tapped.
  - For slash chords chords-db lacks, fall back to the chord without its bass, and mark the frame with the bass note (e.g. "/D") so it isn't mistaken for the slash voicing.
- **Cycle.** A tap selects the next shape for that chord and auditions it on guitar through chordee's own engine. The audition follows the listen-mode loading and cancel rules. It doesn't need listen mode switched on.
  - The frame shows its position, e.g. "2/5", so players know there are more.
  - A long press, or a right click, steps backwards. That's optional; if added, record it under Decisions.
- **Playback.** When frames are on, the playback instrument is guitar and the chord has a shape, the listen-mode audition plays exactly that shape's sounding notes. They come from chordl-guitar `positionToMidi` with the guitar `openMidi`.
  - The bass-note behaviour stays as it is today (`useBass`).
  - The replay button's same-harmony cycling (0020) steps the frame selection instead of the generic voicing list, so the strip and the sound never disagree.
  - With frames off, or for a chord with no shape, playback is unchanged.
- **Persistence.** The chosen shape is stored per chord key in optional chart data. Store the shape's identity (frets and base fret), not only its index, so a chordl data update can't silently swap shapes. Fall back to the first shape when there's no match.
  - Old charts load unchanged.
  - Older builds must ignore the new field without failing validation.
- **Transpose or key change:** the chord keys change, so the selections reset to the first shape. That's acceptable.
- **Print and PDF:** when frames are on, the strip appears at the top of the printed or exported page, using the displayed shapes.
- **Themes:** the frames are readable in light and dark (chordl's UI theme tokens).

## Constraints

- **Dependency:** add `@pepperhorn/chordl-react` (≥ 0.6.0, the release with mini frames; with chordl 0060 if published) and `@pepperhorn/chordl-guitar` from npm. The human approved this dependency on 2026-12-12.
  - Use chordl's `GuitarChord` (size `mini`) for each frame, and `lookupGuitarChord` for shapes.
  - chordl's `GuitarChordStrip` has no controlled position or tap-to-cycle, and plays through chordl-listen. Compose chordee's own strip from `GuitarChord` instead.
  - Don't use chordl-listen or smplr playback.
- **Bundle:** the frame renderer must load lazily. chordl already lazy-loads `GuitarChordImpl`. With frames off, no svguitar code should load. Report the size of the initial entry chunk before and after.
- **Layout:** the strip sits outside the chart SVG as DOM above it, unless the implementer finds a cleaner route. Either way, bar packing and line breaking for the chart don't change. 0028/0031 parity snapshots must stay zero-drift with frames off.
- **Class names:** add contextual class names, e.g. `guitar-frame-strip`, `guitar-frame`, `guitar-frame-noshape`.
- **Fonts:** frame text follows chordl. Don't override it.

## Acceptance criteria

- [ ] **AC1:** With frames off, nothing changes: the layout parity snapshots and the PDF are byte-identical to main, and no svguitar chunk is requested (network log).
- [ ] **AC2:** Turning frames on for April Showers (`scripts/fixtures/april-showers.ts`) shows one mini frame per distinct chord, in first-seen order, with no duplicates. The strip has no sideways scroll at 320, 390 and 1280 px.
- [ ] **AC3:** Tapping a frame cycles its shape (position label n/N advances and wraps), and every bar with that chord plays the new shape.
- [ ] **AC4:** With the instrument on guitar, the MIDI notes the audition sends equal `positionToMidi(displayed shape)` (plus the unchanged bass note), for at least 3 chords including a slash chord. Use a unit test on the note list plus a sampler-level browser check.
- [ ] **AC5:** Replay cycling with frames on advances the frame's displayed shape and the sound together.
- [ ] **AC6:** The selections survive save → reload. A chart saved with selections validates under the current schema, and a chart without the field loads unchanged. Test round-trips: no field, selections present, and a stale shape that falls back to the first shape.
- [ ] **AC7:** A chord with no shape shows the placeholder. A slash chord with no slash shape shows the bass-less shape with its bass marker.
- [ ] **AC8:** The PDF export with frames on includes the strip with the selected shapes. Attach the PDF and a screenshot.
- [ ] **AC9:** Frames are readable in light and dark (screenshots). The keyboard works: Tab reaches each frame, and Enter or Space cycles it.
- [ ] **AC10:** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` pass.

## Open questions

None blocking. Dispatch waits on the npm publish of chordl-react ≥ 0.6.0 (ledger Waiting on).
