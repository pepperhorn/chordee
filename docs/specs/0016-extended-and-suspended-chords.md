# 0016 — Extended and suspended chord notation

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0016
- **Plan:** [Implementation](../plans/0016-extended-and-suspended-chords.md)

The operator reproduced combinations like `G13…♯13` and asked for the natural 11 and 13 choices before their altered choices in the mobile drawer, plus correct 7sus and 9sus notation.

1. **Make each explicit upper degree exclusive.** Picking ♭13 or ♯13 replaces the natural 13 in the mobile panel and written chord. Do the same for 11 versus ♭11/♯11, including an explicit add11/add13 at the matching degree. When replacing an 11 or 13 base quality, preserve its lower dominant tones, existing unrelated alterations, bass and other slot fields. E.g. plain `G13 → G9♭13`; `G13♯9 → G7♯9♭13` must not resurrect a conflicting natural ninth. Selecting natural 11 or 13 removes the matching altered degree, not unrelated degrees. A typed mobile conflict is rejected before writing, and existing imports are not silently rewritten on load. One real edit is one Undo step. Previous 6/9, add/omission and ninth rules remain intact.
2. **Order the drawer by degree.** In the same Extensions & bass grid, put **11, ♭11, ♯11** together in that order, and **13, ♭13, ♯13** together in that order. No duplicate controls. Preserve the palette, grey unavailable states and tap targets.
3. **Use 7sus and 9sus.** Keep `sus2` and `sus4` unchanged. The mobile builder can combine sus with 7 and 9 and displays `G7sus` and `G9sus`, not `Gsus7` or `Gsus9`. A 7sus is the sus4 chord with a minor seventh (1, 4, 5, ♭7); 9sus adds the natural ninth (1, 4, 5, ♭7, 9). Pressed keys reflect actual degrees. Toggle 9 off to return to 7sus; 7 off from 9sus returns to sus4. Altering the ninth on 9sus leaves 7sus plus the alteration. Parse and round-trip the new spellings via text/Nashville and use the same spellings across chart and exports.
4. **Keep legacy charts sounding the same.** The old stored `sus9` has no seventh. Preserve its existing tones and raw stored quality, accept its old input spelling for compatibility and display an explicit `sus4add9` spelling (also parseable) so the old harmony isn't relabeled as the new 9sus. An explicit builder action can select the new shape. Keep compact keypad behavior outside these two chord forms, preserve read-only guards, and don't change old chart data on selection.

No new dependencies, database migration, live writes, direct deployment, or unrelated UI redesign. Browser validation is local; physical audio/device proof is not implied.
