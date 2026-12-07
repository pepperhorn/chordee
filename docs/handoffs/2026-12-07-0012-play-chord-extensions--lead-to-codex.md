# Handoff: 0012 — Play written chord extensions (lead → Codex)

- **Type:** dispatch · **Date:** 2026-12-07
- **Branch:** `orch/0012-play-chord-extensions` · **Preview port:** 5320
- **Spec:** [Playback extensions](../specs/0012-play-chord-extensions.md)
- **Plan:** [Task 0012](../plans/0012-play-chord-extensions.md)
- **Status:** closed

The score displays Ebmaj7b9, but audio-engine currently passes only root and
quality to chordToPitchClasses. Library variants and guitar trimming can
lose upper tones too. Fix the notes actually played. Keep the existing chord
format, editor, and sound resources unchanged. No credentials, live sampler
network fetch, production, or change to the user's dev server. Use orch-deslop
and open a feature draft against main. GBrain: `projects/chordee`.

## Receiver ack

I will make piano and guitar play the written extensions, including Fb above
the octave in Ebmaj7b9, across default and repeated voicings. I will preserve
ordinary triads, sevenths and slash basses. Proof will use an offline sampler
fake through `playChord`; no browser, dev server, service or physical listening
test. This feature branch starts at `8f1dc5f5db81fec64c53b2b7992aa5365d9d40a7`.
No open scope questions. GBrain project context checked in `projects/chordee`.
