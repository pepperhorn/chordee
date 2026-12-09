# Handoff 0024 — Set note durations on offbeats (lead → Codex)

- **Date:** 2026-12-10 · **Type:** dispatch · **Status:** closed
- **Ledger:** 0024 · **Spec:** [Offbeat durations](../specs/0024-eighth-quarter-eighth.md) · **Plan:** [Implementation](../plans/0024-eighth-quarter-eighth.md)
- **Branch:** `orch/0024-offbeat-note-durations` · **Worktree:** created by T3 · **Port:** 5440
- **Base:** `335bda504f724d670f8996d6931dd42abb712f55` · **Implementer:** codex/gpt-6.2-sol (high)

## Goal and scope

Write an individual note duration on the selected subdivision in Rhythm without moving its onset. No pattern shortcut. Put a quarter on 1& or 3&, spanning the next downbeat without adding an attack there. Support the same edit for shorter values so the user can build the corresponding shorter figures. Preserve the scope and owned files from the plan.

## Acceptance and verification

Use the spec's metrical examples and confirm the three attacks on the grid and the printed symbols, including the single offbeat quarter instead of a visible tied pair. In the same local fixture, exercise undo/redo, read-only, edits after the hold, overlap rejection without losing an explicit chord or rest, and JSON reopen. Show the affected spans in the editor and a real PDF. The broken baseline cannot assign a duration independently of changing the subdivision grid. Run the full Node verification and focused browser replay. Run orch-deslop and reverify. Open/link a draft PR and return exact-head evidence.

## Known gotchas

GBrain `projects/chordee` records the explicit rejection of a preset. The today-landed base includes the chord drawer, PDF fit and beam joins. The speaker PR owns `MobileChordEntry.tsx`, playback and shared browser assertions. Leave those and the PDF compositor untouched. Use exact timing rather than equal SVG distances for span decisions. Do not disguise a continuation as a rest. Durable format may extend only the optional local chart value named in the plan. No service or storage migration, live calls, merge, watch, or deploy.

## Receiver ack

Acknowledged at dispatch `a9701aee060942907253bc24da454aee43169b25`. I will keep the Rhythm grid as the onset selector, add independent durations for individual sounded slashes, and verify chart/PDF engraving, history, conflicts and local chart round-trip. I will keep 0020, shared browser checks and the PDF compositor untouched, then hand back a draft PR. No open questions.
