# 0021 — Mobile extension spelling and availability

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0021
- **Plan:** [Implementation](../plans/0021-mobile-extension-spelling.md)

1. In Extensions & bass, grey out a redundant add or one that should use the next structural degree. For example, on `Abm9#11`, `add13` is unavailable and **13** writes `Abm13#11`, keeping minor quality, the sharp 11 and any slash bass. An 11th, natural or altered, counts. Likewise use **11**, not `add11`, over a structural ninth. Keep useful standalone adds and let an already-written add be turned off even when it couldn't be added anew. Normalize the reported legacy combination when the user explicitly picks 13, never on open. Keep existing one-add, 6/9 and upper-degree conflict rules.
2. Grey unavailable omissions quietly. `no3` and `no5` are mutually exclusive: when one is on, the other is grey until the selected one is turned off. `no5` is also grey when a sharpened or flattened fifth is already present. Do not change unrelated chord tones or write history when a key is disabled.
3. Grey ♯5 and ♭5 until a written 9th, 11th or 13th is present (natural or altered, including a supported explicit upper add). A triad or seventh alone does not unlock them. Keep the named augmented, diminished and half-diminished choices. The augmented triad on D is `Daug`, never a natural D with the ambiguous displayed suffix `#5`. Show `Daug` for the equivalent legacy D-major-plus-♯5 chord without mutating old charts or reinterpreting root accidentals. An existing selected legacy alteration can be removed.
4. Label the mobile control **Slash bass / Over**. Keep its select semantics, states and ability to enter `C/E` without the keyboard. Do not add instructional copy.

Keep visual notation, text, chart export and playback in agreement. New minor upper spellings must round-trip in Chords and Nashville; the reported promotion must retain the existing written tones including the minor third and raised 11. Leave compact keypad rules, stored legacy data, unrelated spelling and playback triggers alone. No dependency, CI, deployment or live data changes.
