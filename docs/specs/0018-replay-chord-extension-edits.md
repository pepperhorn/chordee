# 0018 — Re-audition after chord extension edits

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0018
- **Plan:** [Implementation](../plans/0018-replay-chord-extension-edits.md)

The operator reports that a chord isn't replaying after an extension edit. Chordee should play the newly edited harmony while Listen is on, including extensions added, altered, or removed without moving the selected beat.

- Reproduce the playback event independently from whether the updated notation appears. Cover an ordinary chord and a Nashville-only chord. The current listener only checks the absolute chord field and deduplicates with formatted display text (which can hide harmony for bass-only labels). Identify exactly which scenarios fail rather than assuming the operator's chart format.
- With Listen on and a playable selected beat, a committed audible edit requests one new audition using the updated root, quality, bass and extensions. The choice of absolute or Nashville should match the score, including slots with both representations. Preserve playback priorities, repeated-selection voicing cycle, existing Bass/instrument controls and read-only listening. No extra sound from an unchanged or disabled tap, unrelated chart edit or with Listen off; no replay of stale harmony from an invalid edit, a cleared beat or after switching documents.
- Keep tap-first mobile behavior, without any additional Play button, alert or modal. Do not change notation rules, stored chart schema or voicing definitions. If a confirmed loading race independently swallows the edit, fix that narrow path too and verify latest-intent behavior without replaying after Listen is off. Do not broaden audio loading, UI or dependencies without evidence.
- The operator also reports missing playback after Clear or N.C. Treat those as a break in audition deduplication. Clearing a beat or marking it N.C. does not audition inherited or stale harmony. Re-entering a chord on that same selected beat must audition once, even when the complete chord matches the one played immediately before Clear/N.C. A root-only draft is not a chord.

Verify notes/events deterministically with a sampler or browser audio stub. Distinguish that proof from real-device or acoustic listening.
