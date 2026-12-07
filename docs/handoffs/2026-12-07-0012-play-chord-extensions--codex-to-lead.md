# Handoff: 0012 — Play written chord extensions (Codex → lead)

- **Date:** 2026-12-07 · **Type:** return · **Status:** closed
- **Spec:** [Playback extensions](../specs/0012-play-chord-extensions.md) · **Plan:** [Task 0012](../plans/0012-play-chord-extensions.md)
- **Dispatch and ack:** [Lead to Codex](2026-12-07-0012-play-chord-extensions--lead-to-codex.md)
- **Branch:** `orch/0012-play-chord-extensions` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-da7d85e8-1421696c6efe917f`
- **Base commit:** `8f1dc5f5db81fec64c53b2b7992aa5365d9d40a7`

## Goal and scope

Make `playChord` send the written chord tones to the sampler in audition and repeat voicings. Changed only the voicing bridge, variant generator, playback engine, and a sampler-contract test, plus the item 0012 docs and handoffs. No editor, parser, schema, dependency, CI, ledger, browser runner, sampler service or deployment changes.

## Return

- **Outcome:** done for implementation and local verification. Draft review and hosted CI are next.
- **PR:** draft against `main`, linked in the implementation thread at creation.
- **Implementation commit:** `4dc9d6af25b2e81fbee926f652d60c191934c795` (the following commit adds this handoff only).
- **Proof of done**
  - The existing parser's `Ebmaj7b9` produced `[63, 67, 70, 62]` on the original piano path. After the fix, the fake Soundfont receives `[63, 67, 70, 74, 76]` on piano and guitar. MIDI 76 is Fb5, 13 semitones above Eb4. The bass sampler receives Eb2 (39).
  - Piano assertions include `C11#11` with MIDI 78 and no natural 11, `C9b9#9` with both 73 and 75 and no natural 9, and `C13` with MIDI 81. The table also covers altered 5ths, 11ths and 13ths, omissions, add tones, 6/9 and quality-only variants.
  - Twelve selections per fixture per instrument test wraparound, substitutions, omissions and guitar range. Each `Ebmaj7b9` selection still emits 76. The compatible `Cmaj9` Rootless Type A preset emits `[52, 55, 59, 62]` on both instruments. Guitar stays within MIDI 40–76 and five chord notes. The high `B13#13` voicing emits `[47, 51, 57, 61, 69]`, preserving both the seventh and compound sharp thirteenth. The test with more than five notes checks explicit tones survive before the implied ninth.
  - The C major piano default is unchanged. The Dm7/A guitar default uses A2 on the bass sampler and the repeat piano shell with bass disabled uses A3 on the piano, without triggering the bass sampler.
  - Node 22.23.5 and npm 10.9.9. Plain `npm ci`, Astro check (0 errors, 0 warnings), seven rendered docs links, PWA artifacts and all 79 tests passed. The sampler-contract test contributes 30 tests. See [the test](../../src/lib/plugins/playback/audio-engine.test.ts).
  - No browser or dev server was run, per dispatch. The fake AudioContext and Soundfont prove the MIDI sent to the sampler. No network audio, listening or physical-device behavior was tested.
- **Decisions made:** Keep the old voicing route for ordinary chords. For chords with written tensions or omissions, use intervals through MIDI realization. Skip presets that miss a written tone in its register or introduce an unrelated pitch. Invert lower notes separately. Fit the guitar voicing by octave before trimming, favoring explicit modifiers, quality extensions and then guide tones.
- **Orch-deslop:** Removed redundant trim and fallback comments, shared the inversion labels, and bounded numeric inversions by the label count. Reran the whole verification block.
- **For GBrain (lead to promote):** `projects/chordee` notes the user report and the requirement to verify MIDI at the sampler. Preserve the distinction between this offline contract and actual sound from the instrument.

## Verify with

```bash
node --version # v22.23.5
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

## Open questions

None for implementation. No merge or deployment was performed.

## Landing follow-up

Final reviewed head `29e7e64` includes the Bass-off duplicate-note correction
and its regression. It passed all 80 tests, including guitar C13 dispatching
48, 52, 58, 62, and 69 once each with no separate bass.
