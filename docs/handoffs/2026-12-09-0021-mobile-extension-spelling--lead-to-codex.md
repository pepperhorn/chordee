# Handoff: 0021 — Mobile extension spelling and availability (lead → Codex)

- **Date:** 2026-12-09
- **Type:** dispatch
- **Ledger:** 0021 · **Spec:** [0021](../specs/0021-mobile-extension-spelling.md) · **Plan:** [0021](../plans/0021-mobile-extension-spelling.md)
- **Branch:** `orch/0021-mobile-extension-spelling` · **Worktree:** created by T3
- **PR:** pending
- **Base commit:** `28482f930a1e68dbad7d6bc877cfd1651abce1b2`
- **Port:** 5410 · **Status:** closed
- **Implementer route:** codex/gpt-6.2-sol (high)

## Goal

Make the phone builder offer the right spelling at the right time, with quiet disablement and a clearer slash-bass label. The reported sheet shows `Abm9#11add13` where the intended spelling is `Abm13#11`. A second phone replay built natural D with ♯5 displayed as ambiguous `D#5`.

## Scope and files you own

Use the exact ownership list in the plan. 0018 owns playback hooks and engine, 0019 owns navigation and the shared browser scripts. Run focused proof separately. Leave the shared scripts untouched this round, flag stale assertions for the integration pass, and don't count them as passing. No live access, deploy, merge or watch.

## Acceptance criteria and verify with

Map each of the four numbered spec criteria to the focused browser evidence and applicable unit tests. On the pinned broken base prove that the reported add13 and triad fifth are enabled and incorrectly spell the chord, and that no3 can replace a selected no5. On the candidate prove those keys are grey in the relevant states, the 13 key writes the correct chord and preserves ♯11 and bass, and Daug matches the original augmented pitches. Show the `Slash bass / Over` label and use the same select to enter and undo a slash bass. Verify required fields and Undo by inspecting real exported JSON. Run Node 22.23.5 verification and orch-deslop as in the plan. Report the integrated browser suite as pending if 0019 still owns the shared scripts.

## Known gotchas / decisions

- [0015](../specs/0015-mobile-quality-keys.md) and [0016](../specs/0016-extended-and-suspended-chords.md) explain current rules. This correction intentionally changes the omission controls from replacement to grey/unavailable.
- GBrain `projects/chordee` records type-or-tap mobile entry and the shared Extensions & bass disclosure. Keep a keyboard-free path.
- Existing format parsing treats root accidentals literally. Do not disguise a genuinely sharp D as Daug.

## Open questions

None blocking. If a proposed implementation would discard unrelated notes or alter historical playback, hand that case back with evidence.

## Receiver ack

I will keep the mobile drawer keyboard-free and make structural extensions, omissions, fifth alterations, augmented spelling and the slash-bass label agree with the chart and its exported data. I will prove the broken base and candidate separately at phone widths, preserve stored chords and playback, and leave the shared browser scripts to 0019. No blocking questions.
