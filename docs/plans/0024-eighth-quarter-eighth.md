# 0024 — Eighth–quarter–eighth across two beats

[Spec](../specs/0024-eighth-quarter-eighth.md)

## Task 0024

- **Depends on:** 0021 mobile chord drawer to release `TouchControls.tsx`, 0022 PDF fit to release the shared bar renderer and supply the export proof path, and 0023 beam joins to supply the finished rhythm glyphs. Do not begin overlapping implementation until these paths are released and the required code is present in the base.
- **Owns:** The rhythm section of `src/components/chord-chart/TouchControls.tsx`, its adjacent feature test, `src/lib/store.ts` and adjacent unit tests, narrowly scoped helpers for two-beat rhythm and their tests, and as needed `src/components/chord-chart/{BarGroup,BeatSlotGroup,BeamedSlashGroup,Slash}.tsx` and print-agnostic layout types/derivation. Owns a new focused local browser check and its handoffs. Do not change common chord-partial behavior, unrelated rhythm tools, editor navigation, the PDF compositor, playback infrastructure, or shared browser scripts.
- **Method:** Fit the exact example into the existing two-eighths-per-beat grid and reuse the existing outgoing tie flag if it safely distinguishes a continuation from a new attack. Derive the combined quarter note in the renderer from a valid two-beat shape. Check data preservation before editing, and don't use a rest to represent the middle note's continuation. Avoid a schema change unless a demonstrated data requirement makes it necessary and gets explicit approval.
- **Verify:** Show the 4/4 case at phone size with attack positions 1, 1&, 2& and no slash/attack at 2. Verify one Undo, Redo, editable subsequent beats, no stale tie after editing, no writes on read-only or incompatible content, JSON round-trip, and SVG/actual PDF agreement. Note that chart audition is not rhythmic transport. Run Node 22.23.5 standard checks and focused Chromium proof, then orch-deslop and reverify. Draft PR only, no live calls or deployment.
