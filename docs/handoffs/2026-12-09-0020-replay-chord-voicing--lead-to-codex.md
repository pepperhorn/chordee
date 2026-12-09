# Handoff 0020 — Speaker replay and voicing cycle (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Status:** closed
- **Ledger:** 0020 · **Spec:** [Speaker replay](../specs/0020-replay-chord-voicing.md) · **Plan:** [Implementation](../plans/0020-replay-chord-voicing.md)
- **Branch:** `orch/0020-replay-chord-voicing` · **Worktree:** created by T3 · **Port:** 5400
- **Base:** `ab39701d12391842d117729980dedc2642645899`, includes 0018 `4533aa5` and 0019 `30406df`
- **Implementer:** codex/gpt-6.2-sol (high)

## Goal

Add a speaker to the mobile Chord row. Replay the selected written chord using the same audio engine, vary the audible voicing without changing the harmony, and leave the chart and selection unchanged.

## Scope and ownership

Use the plan. The 0021 integration owns the existing shared browser scripts. Do not edit them or its chord rules, formatter or voicing bridge. Keep any new browser replay separate. Own only the mobile Chord row or its nearby subcomponent and scoped CSS, playback, focused tests and 0020 handoffs. No live access, merge, watch or deploy.

## Acceptance and verification

Prove at 320px, 375px and 390px that the speaker is targetable and doesn't focus the field, move the beat, write history, or submit a draft. Verify off/on automatic Listen, read-only, Nashville, silent blank and N.C., delayed sampler and selection cancellation. Determine distinct voicings from the notes actually sent, including guitar fitting and Bass state, and demonstrate wrap and single-choice fallback.

The F7 sample with Guitar and Bass on has expected harmony F, A, C and E-flat. Old repeats 3–5 and 7 in one-based order use unwritten G/D, and one uses B (C-flat) while omitting C. On the candidate every replay of an ordinary chord must stay in the written pitch set. A written tension or slash bass remains audible where applicable. Prove the broken candidate condition and the result using independent expected pitches and the sampler boundary. Keep the prior automatic audition regressions passing.

Run Node 22.23.5 plain `npm ci`, check, docs, PWA, Vitest and the focused local browser runner. Run orch-deslop and reverify. Open/link draft PR and return exact head, results and proof limits. Conditional follow-ups on voice leading not required.

## Known gotchas

GBrain `projects/chordee` records the keyboard-optional speaker request. Ledger S24 records the F7 audit and the broader sweep. Do not infer acoustic proof from MIDI.

## Receiver ack

Acknowledged at dispatch `4f5c7228af1e1ec66efe2b0f4e3eccf23091a7b8`. I will add mobile speaker replay through the existing audition engine and cycle distinct sampler MIDI voicings while preserving the written pitches, including F7 with Guitar and Bass. I own the Chord row, scoped CSS, playback and separate fixtures only. The shared browser scripts and chord-quality bridge stay with 0021. I will return a verified draft PR without merging, watching, deploying or testing against live services. No open questions.
