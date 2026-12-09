# 0020 — Replay chord and cycle voicings

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0020
- **Plan:** [Implementation](../plans/0020-replay-chord-voicing.md)

Add a speaker icon to Chordee's mobile Chord panel beside the selected chord. The operator wants to hear the same chord again without changing a note, with a different voicing on each press.

- A 44×44px speaker button with the accessible name **Replay chord** plays the currently selected written chord, including Nashville-only, extensions and slash bass. It is available in read-only charts and when automatic Listen is off. Disable it for blank/N.C. or a root-only draft. A press does not edit, commit draft text, move to another beat, open the keyboard, or add history.
- Replay uses the current instrument and Bass setting. The first replay after an automatic audition tries the next voicing. Further presses cycle through distinct audible voicings of the same chord, skipping candidates that collapse to the same MIDI notes after guitar fitting. Wrap when the distinct alternatives are exhausted. If only one voicing is available, replay it rather than changing harmony. A changed chord starts its own cycle.
- Use the same playback path as Listen so a tap can't double-fire against the automatic listener or play the wrong chord after an async load or selection change. Preserve 0018's silent Clear/N.C., no-op and stale-audio safeguards. Test loaded and delayed readiness if the existing path can wait.
- Preserve 0019's matching arrow sizes, layout and behavior at 320/375/390px with the new control. No visual raw-text button, extra settings, new chord/voicing library, account changes or deployment.
