# 0024 — Eighth–quarter–eighth across two beats

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0024
- **Plan:** [Implementation](../plans/0024-eighth-quarter-eighth.md)

Add a keyboard-free Rhythm control for the operator-confirmed figure. On quarter-note beats 1 and 2 it attacks on **1**, the **& of 1**, and the **& of 2**. The middle slash is a single quarter note held through beat 2. Do not show a fourth attack or substitute a visible tied pair for the requested engraving.

- Select beat 1 of a compatible 4/4 bar and choose **Eighth–quarter–eighth**. Write exactly the two-beat figure, in one Undo frame. No typing, auto-advance, or changes to the other beats.
- Keep attacks and harmony attached to their actual metrical positions. Keep untouched lyrics, dynamics, section and measure data. If applying the figure would discard existing rhythm or harmony at the held beat, disable it rather than losing data. Incompatible meters, missing following beats and read-only charts don't write anything.
- The chart preview, exported/reopened chart and downloaded PDF agree on three printed attacks and durations **½, 1, ½** beats. Existing unmodified charts render as before. Preserve Undo/Redo and editing after the preset.
- This is one specific figure, not a transport, a general free-duration editor, or a notation redesign.
