# Handoff: 0016 — Extended and suspended chord notation (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0016
- **Branch:** `orch/0016-extended-and-suspended-chords` · **Worktree:** T3 · **Port:** 5360
- **Base:** `c89f6d45917a79d08f9431d1dbed08c30a4b3649` · **Status:** closed
- **Docs:** [Spec](../specs/0016-extended-and-suspended-chords.md) · [Plan and verification](../plans/0016-extended-and-suspended-chords.md)

The live screenshot showed 13 selected together with ♯13 in the mobile drawer, with the natural 11 and 13 keys below their altered counterparts. The operator wants compatibility rules, ordered controls, and `sus2`, `sus4`, `7sus`, `9sus` spelled exactly. The spec also protects the old no-seventh `sus9` harmony in saved charts. GBrain `projects/chordee` records 0015 mobile palette and compatibility decisions.

The plan owns files and lists required before/after local browser, notation and sampler proof. No secrets, live account edits, deploy, or merge.

## Receiver ack

Ack (Codex): I will make 11 and 13 exclusive with their altered variants in the
mobile editor, group each degree in the drawer, and carry dominant 7sus and 9sus
through entry, display, export, and playback. Saved `sus9` remains the old
no-seventh harmony. I will verify the pinned baseline and candidate locally,
keep 0017 and schema/store changes out, and hand back a draft PR only. No open
questions. GBrain context: `projects/chordee`.
