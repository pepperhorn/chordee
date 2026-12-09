# Handoff: 0018 — Re-audition after chord extension edits (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0018
- **Branch:** `orch/0018-replay-chord-extension-edits` · **Worktree:** T3 · **Port:** 5380
- **Base:** `35c1ef713394af9601c7bfe5d7c7bc126ec828e8` · **Status:** closed
- **Docs:** [Spec](../specs/0018-replay-chord-extension-edits.md) · [Plan and verification](../plans/0018-replay-chord-extension-edits.md)

The operator reports “Chord isn't replaying on extension change”. Inspect the Listen hook and live edit path before patching. `useListenMode` currently auditions only `slot.chord`, keys edits by `formatChord`, and calls the sampler while loading can still be in flight. The user did not specify notation, device or load state. Establish which cases fail with controlled proof; do not label a hypothesis as the diagnosis. GBrain: `projects/chordee`, 0012 upper-extension playback and 0016 new suspended spellings. Keep all prior chart and MIDI rules unchanged.

See the plan for exact file ownership, before/after tests and deliverables. No credentials, production writes, deploy, or merge.

## Receiver ack

Accepted on the isolated worktree at `9c7878fb100decec199c21092588ea0d342aed91`. I will first capture actual audition events for selected-beat extension edits in ordinary, Nashville-only and dual slots, then fix only demonstrated playback failures within T1 ownership. The operator's notation, device and load state are unknown. Local deterministic proof will be reported separately from physical-device or acoustic listening. No scope questions before reproduction.
