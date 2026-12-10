# 0026 — Engrave long rhythm notes, rests, and ties

- **Status:** approved · **Date:** 2026-12-10 · **Ledger:** 0026
- **Plan:** [Implementation](../plans/0026-long-rhythm-engraving.md)

The user asked to fix the April Showers ending. The imported data already stores the whole-note G6 and its outgoing tie to the last bar’s quarter. The score instead draws four identical slashes and an unconnected curve, then uses eighth-rest glyphs for the remaining beats. The scan uses a quarter rest followed by a half rest. Fix the editor and exported PDF without requiring a new import or changing chord onsets.

## Acceptance criteria

- [ ] The April Showers ending shows one whole-note G6, no attacks on its covered beats, a tied quarter note on the next downbeat, a quarter rest on beat 2, a half rest over beats 3–4, and the original final barline. Preserve chord, section and beat positions, and do not repeat the G6 symbol on its tied continuation.
- [ ] A tie reaches its receiving note when both notes fit on one system. When they wrap, it exits the first system and resumes at the beginning of the next. A rest or absent receiver must not be bridged by a tie.
- [ ] A half-note division engraves one duration-distinct slash and hides only its covered default glyph. A whole division cannot hide an explicit chord, rest, or authored rhythm in another slot. Keeping a beat on the editor's selection grid does not require drawing an attack there.
- [ ] Keep the existing offbeat eighth–quarter–eighth and short/beamed rhythm behavior. A reopened or read-only chart shows the same musical ending. PDF preview and download agree with the score at narrow and multi-bar widths, allowing for different line breaks.

No schema migration, new editing mode, playback work, PDF import, optional chords, or deployment. Use the current document fields. A rendering fix must not mutate imported chart data.
