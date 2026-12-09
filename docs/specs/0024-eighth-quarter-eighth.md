# 0024 — Set note durations on offbeat subdivisions

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0024
- **Plan:** [Implementation](../plans/0024-eighth-quarter-eighth.md)

The operator wants to assign a duration to any supported subdivision in the Rhythm panel, not insert a preset pattern. Pick a slash on the grid and set its duration to **Quarter**, **Eighth**, or **Sixteenth**. Its onset stays where it was selected, even when the note extends beyond the beat. The subdivision grid is how the user selects the start, not the duration of the selected slash. This must work without the on-screen keyboard.

- On 4/4 beats 1–2 and 3–4, the user can place a quarter on **1&** or **3&**. An eighth before it and an eighth after it create the requested **eighth–quarter–eighth**. Do not re-attack or draw a separate slash on the intervening downbeat. Show the middle quarter as one note.
- The same note-duration edit works for shorter figures, including **sixteenth–eighth–sixteenth** and **thirty-second–sixteenth–thirty-second** on an appropriate subdivision grid. Test those as combinations of ordinary edits, not as shortcuts. An eighth or sixteenth can also start on the **&**.
- One real change is one Undo frame. Keep untouched lyrics, dynamics and harmony attached to their positions. Cover only the unedited default attacks inside an extended span. Do not silently overwrite an explicit attack, rest or chord to make room. A span that is read-only, cannot fit within its measure or would overwrite explicit content is unavailable.
- Show the same starts and durations in the chart and PDF, and preserve them when saving, reopening or exporting/importing a chart. Existing charts, simple divisions and regular rhythm entry continue to behave as before. No transport or broad notation redesign is included.
