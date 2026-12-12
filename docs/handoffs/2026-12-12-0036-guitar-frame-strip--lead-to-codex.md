# Handoff 0036 — guitar frame strip (lead → codex)

- **Date:** 2026-12-12
- **Task key:** 0036 (single task)
- **Branch:** `orch/0036-guitar-frame-strip` · **Port:** 5560 · **PR:** draft against `main`
- **GBrain:** `projects/chordee` (no prior chordee/chordl integration pages)

## Goal

Implement [spec 0036](../specs/0036-guitar-frame-strip.md): an optional strip of chordl mini guitar frames above the chart, with tap-to-cycle shapes, guitar playback that matches the displayed frame, and shapes that save with the chart. The spec is the source of truth. This doc is the plan.

## Context you need

- **chordl:** chordl source is at `~/chordl` (read-only reference; don't edit it).
  - `packages/chordl-react/src/components/GuitarChord.tsx` holds the props: `chord`, `size: "mini"`, `showTuning`, `capo`, `activeStrings`.
  - `GuitarChordStripImpl.tsx` shows how chordl looks up and orders the strip. Copy the approach, not the playback.
  - In `packages/chordl-guitar/src/`, `lookupGuitarChord(label, instrument)` returns all shapes, `positionToMidi(pos, INSTRUMENTS.guitar.openMidi)` gives sounding MIDI, and `splitLabel`/`toDbSuffix` map chord labels.
- **chordee playback:** `src/lib/plugins/playback/audio-engine.ts` `playChord` (generic voicings with `voicingIndex`) and `useListenMode.ts` (harmony key, `lastPlayed` cycling, replay).
- **Schema:** `src/lib/schema.ts` (`ChartMetaSchema`, line ~166, preprocess migrations).
- **Print and PDF:** `src/lib/pdfExport.ts`, `src/lib/pdfPages.ts`.
- **Chord display string:** the existing chord formatter (`formatChord`, used in `TouchControls.tsx`).

## Tasks

1. **Dependencies.** Add `@pepperhorn/chordl-react@^0.6` and `@pepperhorn/chordl-guitar` (use `npm i --legacy-peer-deps`, then commit the lockfile). Confirm the installed chordl-react has `size="mini"`. If npm only has <0.6.0, stop: write `Blocked: chordl-react 0.6 not published` in the ack and hand back.
2. **Chord → label → shapes module** (`src/lib/guitarFrames.ts` + test):
   - harmony key, matching `selectedHarmony` in `useListenMode.ts`; lift it into a shared helper rather than duplicating it
   - distinct chords in first-seen order across sections, including optional groups and Nashville
   - the chordl label for each chord
   - shapes, with the slash fallback and its bass marker
   - matching a stored selection, falling back to the first shape
   - sounding MIDI for a shape
3. **Schema:** add an optional `guitarFrames` field to chart meta, e.g. `{ enabled: boolean, selections: Record<harmonyKey, { frets: number[], baseFret: number }> }`. You choose the exact shape; record it under Decisions. Old charts must load unchanged. Add a store action to toggle it and to set a selection (undoable).
4. **UI:**
   - Add the toggle where the chart display options live.
   - Build the `GuitarFrameStrip` component: a wrapping grid that never scrolls sideways, with each frame a button showing n/N and a no-shape placeholder. It goes above the chart in Full and in both Compact styles.
   - Tapping a frame cycles its shape and auditions it.
5. **Playback:** add a path in `audio-engine.ts` that plays explicit MIDI notes (guitar plus the existing bass logic). In `useListenMode`, when frames are on, the instrument is guitar and a shape exists, play the selected shape. Replay cycling steps the selection.
6. **Print and PDF:** render the strip at the top of the first page with the selected shapes (svguitar SVGs can be serialised and drawn with the chart raster).
7. **Proof:**
   - Run the verify command.
   - Check the preview at 320, 390 and 1280 px in light and dark.
   - Check the network log with frames off (AC1).
   - Run the parity snapshots unchanged (`scripts/layout-parity/`).
   - Report the size of the initial entry chunk before and after.
   - Attach a PDF.

## Scope

- **In:** `package.json`, `package-lock.json`, `src/lib/guitarFrames.ts` (new) and its test, `src/lib/schema.ts`, `src/lib/store.ts`, `src/lib/plugins/playback/*`, a new `src/components/chord-chart/GuitarFrameStrip.tsx`, the chart container or toolbar where the strip and toggle mount, `src/lib/pdfExport.ts` / `pdfPages.ts`, tests and check scripts for these, plus your own handoff files.
- **Out:** layout engine packing (`src/lib/layout/*`), chord rendering, frames inside bars (that's 0037), and any edits under `~/chordl`.

## Acceptance criteria

AC1–AC10 in the spec. Record evidence for each in the return handoff.

## Verification

```
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH; npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```
Dev server: `npm run dev -- --host 0.0.0.0 --port 5560`.

## Open questions

None. If chords-db naming doesn't map a chordee quality (e.g. `hdim7`, `6`, `13`), map it in `guitarFrames.ts`. If you can't, treat it as no shape and list it in the return handoff.

## Receiver ack

I will add the optional, saved guitar frame strip above the chart, share shape selection with guitar listen mode and replay, and include the selected frames in print and PDF. I will verify AC1–AC10 on port 5560, including disabled layout and export parity, then return the evidence in a draft PR. I will work in the declared files. No open questions at acknowledgement. GBrain project context: `projects/chordee`.
