# 0014 — Type or tap chords in the mobile editor

- **Status:** approved · **Ledger:** 0014 · **Plan:** [Implementation](../plans/0014-mobile-chord-editor.md)
- **Author:** lead · **Date:** 2026-12-09

## Problem and direction

On the current mobile editor, seven of eight chords in the 390px progression can be entered. There is no exposed entry path for `C/E`; the desktop text field writes it correctly. At 320 and 375px even the common `m7` key needs scrolling, and at 320px the dock can cover part of the selected beat. The operator asked to push the change after seeing the interactive mobile concept. Recreate the demonstrated interaction in Chordee using the real chart, store, parser, and responsive shell. The standalone demo is a visual reference, not source code.

## Acceptance

- **AC1 — Type or tap.** Keep the touch keypad as the default. Replace the separate chord-name/double-readout with one plainly labeled **Type chord** field for the selected beat. No automatic keyboard on selection, navigation, or a keypad tap. Only direct activation (or keyboard navigation) focuses the text field. Explicit **Next** or keyboard Enter commits valid edited text via the shared chord-entry action and advances one position. At the final position, allow commit without wrapping. An untouched entry simply navigates, adds no history, and never overwrites an inherited chord or N.C. Handle invalid text in place with clear feedback, no mutation, no advancing, and a retry. Blank, inherited, N.C., and written states must be distinguishable. Existing chord and Nashville text syntax still uses the common parser and notation mode. No text editing on read-only documents.
- **AC2 — Build a chord from the top-level controls.** Keep Root, Petaluma accidentals, and six primary keys **maj · min · sus · dim · 7 · 9** (in that order) usable without scrolling the touch key area at 320×568, 375×667, and 390×844. The four chord families are mutually exclusive. The degree buttons build on the selected family instead of replacing it with an unrelated preset. Show the actual pressed state from the written chord, and update the score on each valid tap. A blank beat still starts with a root draft. One valid builder edit is one Undo step; no-op taps add none. Put Chord, Rhythm, and Properties in a single selector and keep Previous, Next, Undo and the selected beat reachable. Preserve 44×44 CSS px mobile chord targets.
- **AC3 — One place for everything else.** Use one labeled **Extensions & bass** disclosure with clearly grouped tensions, slash bass, and other chord types. Move all existing shapes not directly buildable from the top row (e.g. aug, sus2, 6, m7♭5, add9) into that disclosure instead of a competing “More chord tools” section. Clear, N.C., and Redo can stay in a separate clearly labeled actions affordance. Show applied tensions and slash bass when the disclosure is closed. Choose ♭/♯ tensions directly and preserve combined ♭9/♯9 and existing fifth rules. The real store representation, spelling, and unrelated chord/slot fields must stay intact. Touch glyphs are still Petaluma (PR #15).
- **AC4 — Guardrails.** Draft text and keypad state must never write to another selection or document. Invalid entry, read-only entry, and navigation without an edit create no history. Rhythm and Properties retain their existing actions. The editor menu must not overlap an expanded dock on short phones. Keep the desktop toolbar and compact keypad behavior unchanged.

## Out of scope

No redesign of the global menu, new audio behavior, demo fixture in the app, dependencies, source schema, public APIs, CSS/theme overhaul, new font assets, telemetry, production access, merge, or deploy. Developer browser emulation can verify functionality, geometry, and focus. Native phone keyboards / physical-device timing remain an explicit separate check.

## Builder spelling

- With no explicit family selected, **7 → 9** builds `C7 → C9`. Choose **maj** while 7 or 9 is active for `Cmaj7` or `Cmaj9`; choose **min** for `Cm7` or `Cm9`. Tapping the active maj or min family again on those built chords returns to the dominant equivalent. Below a seventh, ordinary major is the default plain chord.
- In these families **9** is a ninth chord and includes the seventh. Turning off **9** returns to the matching seventh chord; turning off **7** clears the dependent **9** and returns to the triad. Someone who wants a ninth *without* the seventh can choose **add9** from Extensions & bass.
- **sus** defaults to sus4; its supported ninth is the existing sus9 (no seventh). **dim + 7** is dim7. The current model has no matching suspended seventh or diminished ninth quality. Do not silently substitute unrelated tones or change the parser/playback to invent those combinations. Give a clear unavailable state for unsupported combinations. Other existing chord types remain intact until the user explicitly chooses a different shape, and stay editable through existing text entry.
