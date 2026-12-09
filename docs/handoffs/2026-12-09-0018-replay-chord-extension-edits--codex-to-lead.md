# Handoff: 0018 — Re-audition after chord extension edits (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Ledger:** 0018
- **Docs:** [Updated spec](https://github.com/pepperhorn/chordee/blob/6883ae94880831be2847b5f66d20261d6daa3ed7/docs/specs/0018-replay-chord-extension-edits.md) · [Updated plan](https://github.com/pepperhorn/chordee/blob/6883ae94880831be2847b5f66d20261d6daa3ed7/docs/plans/0018-replay-chord-extension-edits.md) · [Dispatch and ack](2026-12-09-0018-replay-chord-extension-edits--lead-to-codex.md)
- **Branch:** `orch/0018-replay-chord-extension-edits` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-ff0be3ee-efe2d07157f49367` · **Preview port:** 5380
- **Baseline:** `9c7878fb100decec199c21092588ea0d342aed91` · **Tested implementation:** `97d21a6aa17887f8ca75aa4ede1fe33ef2f5b85e`
- **Outcome:** done for implementation and local verification. Draft review and hosted CI are next.
- **PR:** draft against `main`, linked in the implementation thread at creation.

## Goal and scope

Replay a committed harmony edit on the selected beat while Listen is on. Play the same chord again if it is written back after Clear or N.C. Only the Listen hook, sampler readiness guard, sampler test, focused browser script and the two handoffs changed. No changes to chord rules, chart storage, voicings, editor controls, dependencies or deployment.

## Proof of done

The [focused runner](../../scripts/check-listen-replay.mjs) exercised the same mobile keypad taps against the pinned baseline and candidate at 390×844, DPR 2, with touch enabled. It separately checked the score text, selected slot ID and exact instrument/MIDI events at Soundfont.start. Only the Soundfont module and AudioContext were stubbed. The chart store and MIDI computation were real.

| Case | Baseline | Candidate |
|---|---|---|
| Warm ordinary C9/G | All three edits already auditioned | One audition each for ♭11 add, ♯11 replacement and removal. Piano MIDI 76 → 78 → neither, with bass MIDI 43 throughout. |
| Nashville-only and dual in Nashville display | Nashville-only was silent. The dual slot selected its absolute Dm7/A and missed all three Nashville edits. | Both resolve degree 5 to C in key F. One audition per edit with piano MIDI 76 → 78 → neither and bass MIDI 36. |
| Dual in Both display | Absolute harmony already played | Absolute C9/G remains the primary harmony and replays each edit. Switching to Nashville does not itself audition. The next tap follows the numeric row. |
| Bass-only /G label | A committed ♯11 edit under an unchanged /G label was silent | One audition with piano MIDI 78 and bass MIDI 43. This is a direct store fixture because the visible mobile harmony edit expands bass-only shorthand. |
| Clear and N.C., then C and 9 on the same beat | No audition when the exact C9 was written back after either action | No sampler starts on Clear, N.C. or the root-only draft. The 9 tap commits C9 and sends exactly one bass 36 and piano 60, 64, 67, 70, 74. No Next or selection change. |
| Ordinary while samples load or context resume is pending | Loading dropped all auditions. Releasing resume scheduled all five queued chords. | No premature starts. Releasing either gate plays only the last C9♯13, including MIDI 82. Listen off, Clear, N.C. and document switch each cancel the pending start. |

The focused run also confirmed that tapping the selected chord again reaches its next voicing, while unchanged and disabled controls, an equivalent chart write, a composer edit, invalid typed text and Listen off are silent. Read-only selection auditions, and Guitar with Bass off sends only guitar events. The [0012 sampler tests](../../src/lib/plugins/playback/audio-engine.test.ts) still verify written MIDI, bass, guitar range and the variant cycle.

Node 22.23.5, plain `npm ci`, Astro check, all seven rendered docs links, PWA artifact check, 188 Vitest tests and the existing full editor Chromium runner passed. Orch-deslop removed a redundant type annotation and kept playback checks at the sampler boundary. The verification commands and focused replay were rerun after cleanup.

### Reproduce

Install the optional Playwright 1.64.1 runner outside the checkout as described in the [browser guide](../../scripts/check-editor-browser.md). For the baseline, serve a clean copy of `9c7878f` on another local port and run the focused script from the candidate checkout with the baseline port and `--baseline`.

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5380
# In a second shell with CHORDEE_BROWSER_MODULES set:
node scripts/check-listen-replay.mjs
CHORDEE_LISTEN_PORT=5382 node scripts/check-listen-replay.mjs --baseline
CHORDEE_BROWSER_PORT=5381 node scripts/check-editor-browser.mjs
```

## Decisions and proof limits

Compare the resolved harmony in consecutive store snapshots, not its formatted symbol or the last playback label. This distinguishes rewriting a chord after silence from an unchanged chart edit. Select the score's primary representation and use the existing Nashville conversion. A selection tap still advances the voicing cycle. A harmony edit starts with its first voicing. Pending requests recheck their identity immediately before the first sampler start, after any load or resume wait.

The operator's chart, browser and load state are unknown. This proves local UI and MIDI behavior, not sample delivery, browser autoplay on a physical device or audible sound. No credentials, live writes, deploy, merge or PR watching. No open implementation question.

GBrain context read: `projects/chordee`. The lead can record the separate warm-notation, Clear/N.C. and async failure modes after review.

## Closeout

Merged as `4533aa5`. Combined main passed 188 tests. The focused sampler replay passed with the test-only updated Next locator in scratch. The durable selector alignment is in 0021. No audible device proof.
