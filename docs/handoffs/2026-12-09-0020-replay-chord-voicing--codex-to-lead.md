# Handoff 0020 — Speaker replay and voicing cycle (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Outcome:** done
- **Dispatch:** [acknowledged handoff](2026-12-09-0020-replay-chord-voicing--lead-to-codex.md) · **Spec:** [0020](../specs/0020-replay-chord-voicing.md) · **Plan:** [0020](../plans/0020-replay-chord-voicing.md)
- **Branch:** `orch/0020-replay-chord-voicing` · **Port:** 5400 · **Implementer:** codex/gpt-6.2-sol (high)
- **Pinned dispatch:** `4f5c7228af1e1ec66efe2b0f4e3eccf23091a7b8` · **Tested app commit:** `78211f67595d1e9a16481e3fa6a06991b5018777`
- **PR:** [#25](https://github.com/pepperhorn/chordee/pull/25)

## Goal and scope

The mobile Chord row replays the selected written chord through Listen's sample engine. Only the Chord row, its grid rule, playback, focused fixtures and the 0020 handoffs changed. No chart store or schema changes. The 0021 shared scripts, chord-quality bridge, formatter and library were left untouched.

## Proof of done

| Criterion | Result |
| --- | --- |
| F7 before and after | Chromium intercepted `Soundfont.start` on the pinned dispatch and the candidate. The baseline had no speaker. F7 + Guitar + Bass repeated on selection emitted unwritten D and G on auditions 3–5 and 7. Audition 5 sent bass 41 and guitar `[57,63,67,71,74]`, with B and no C. The candidate's automatic audition plus ten speaker presses each sent bass 41 and the written classes F, A, C and E-flat. |
| Distinct pitches, wrap and single choice | Actual MIDI confirmed four distinct F7 voicings on Piano and Guitar with Bass on and off. `Ebmaj7b9/Ab` cycled three or four per setting, retaining F-flat MIDI 76 and low A-flat MIDI 44 or 56. `Cm7b13` had two identical fitted guitar inversions on the baseline. The candidate skips the duplicate `[43,46,48,51,68]`, plays the remaining inversion, and wraps. `Cno3no5` replays the single available voicing without adding other pitches. |
| Chord row and chart state | Chromium touch at 320×568, 375×667 and 390×844 (DPR 2) measured all three buttons at 44×44 CSS px. Speaker taps with an unapplied `Gm7` draft auditioned the written D chord once without focusing the field or changing the draft, selection, chart or history. Both arrows still navigate, and Tab from the field still reaches Next. |
| Availability and cancellation | Listen on advances from the completed automatic voicing. Listen off is silent on selection and the speaker still plays. A read-only Nashville-only chart sounded its selected degree with edits disabled. Blank, N.C. and keypad root-only drafts disabled replay. With delayed samples, speaker and Listen issued one audition between them. Moving to a different beat with Listen off canceled the waiting speaker without emitting stale MIDI. |
| Existing automatic Listen | The 0018 browser replay passed using a scratch copy with its pre-0019 `Next` selector changed to `Next beat`. Extension edits, Clear and N.C. repaints, no-ops, notation and delayed cancellation passed. The tracked shared script is unchanged and still has the stale selector on the pinned base. |
| Built mobile editor | The shared `--mobile-entry-only` journey passed at all three widths in a scratch copy. Two fixture assumptions needed updating for the new control: count arrows independently of other buttons and expect Replay chord in the Tab order between Previous and the field. The tracked shared script was not edited. |
| Standard checks | Node 22.23.5 plain `npm ci`, Astro check, the nine-page build and seven docs links, generated PWA artifacts and 193 Vitest tests. Orch-deslop removed the chained request assignment and shortened the MIDI-filter comment. Verification was rerun after cleanup. |

## Verify with

Use Node 22.23.5 and the [pinned optional Chromium setup](../../scripts/check-editor-browser.md).

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5400
# In another shell with CHORDEE_BROWSER_MODULES pointing to Playwright 1.64.1:
node scripts/check-speaker-replay.mjs
# Serve pinned dispatch 4f5c722 separately to run the negative fixtures:
CHORDEE_SPEAKER_PORT=5401 node scripts/check-speaker-replay.mjs --baseline
```

## Decisions made

- Match the fitted written voicing's pitch classes, counting the bass. This rejects reharmonizations and incomplete presets (including the old Dm7/A shell), while retaining the existing five-note guitar fit when the chord is too dense. Deduplicate after that fit and keep explicit slash notes at the bottom in either Bass setting.
- Share one request and cycle between Listen and the speaker. Increment only after the sampler plays. A changed harmony or playback setting resets the cycle, and a superseded request cannot emit notes when samples arrive.
- Normalize stored B-sharp to a playable C pitch only at the audio boundary. This doesn't change written spelling or text entry.

## Known gotchas and follow-ups

- GBrain `[default:projects/chordee]` records the operator's keyboard-optional speaker request and prior sampler-boundary checks. The ledger's S24 documents the F7 sweep. The shared mobile geometry assertion also counts every Chord-row button as an arrow. Route those selector and Tab-order updates through the combined 0021 integration.
- MIDI and state/layout proof only. No physical-device keyboard, real sample listening, live app testing, merge, watch or deployment.
