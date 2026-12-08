# 0014 — Type or tap chords in the mobile editor

- **Status:** approved · **Ledger:** 0014 · **Plan:** [Implementation](../plans/0014-mobile-chord-editor.md)
- **Author:** lead · **Date:** 2026-12-09

## Problem and direction

On the current mobile editor, seven of eight chords in the 390px progression can be entered. There is no exposed entry path for `C/E`; the desktop text field writes it correctly. At 320 and 375px even the common `m7` key needs scrolling, and at 320px the dock can cover part of the selected beat. The operator asked to push the change after seeing the interactive mobile concept. Recreate the demonstrated interaction in Chordee using the real chart, store, parser, and responsive shell. The standalone demo is a visual reference, not source code.

## Acceptance

- **AC1 — Type or tap.** Keep the touch keypad as the default. Replace the separate chord-name/double-readout with one plainly labeled **Type chord** field for the selected beat. No automatic keyboard on selection, navigation, or a keypad tap. Only direct activation (or keyboard navigation) focuses the text field. Explicit **Next** or keyboard Enter commits valid edited text via the shared chord-entry action and advances one position. At the final position, allow commit without wrapping. An untouched entry simply navigates, adds no history, and never overwrites an inherited chord or N.C. Handle invalid text in place with clear feedback, no mutation, no advancing, and a retry. Blank, inherited, N.C., and written states must be distinguishable. Existing chord and Nashville text syntax still uses the common parser and notation mode. No text editing on read-only documents.
- **AC2 — Compact everyday controls.** Put Chord, Rhythm, and Properties in a single calm selector, preserving the existing underlying tools. Keep previous beat, the chord field and Next obvious, make Undo reachable without a scroll, and keep roots, Petaluma accidental glyphs, and common qualities (maj, min, 7, maj7, m7, m7♭5) usable without scrolling the touch key area at 320×568, 375×667, and 390×844. Keep the visible selected beat in the score on entry and advance, including at 320px. All existing qualities and clear, N.C., and redo remain available under the additional tools; do not shrink mobile chord tap targets below 44×44 CSS px.
- **AC3 — Extensions and bass.** Add a labeled **Extensions & bass** disclosure that shows active modifiers while collapsed. Let a user enter/remove a slash bass using the keypad UI and choose flat/sharp tensions directly without tapping through a cycle. Preserve all existing extensions, including combined ♭9/♯9 spelling and the relationships involving the fifth. Keep the current store representation and preserve unrelated chord and slot fields. Existing root + quality drafting for blank beats, in-place root/quality changes, and one-step Undo remain intact. Root accidental display stays Petaluma (PR #15).
- **AC4 — Guardrails.** Draft text and keypad state must never write to another selection or document. Invalid entry, read-only entry, and navigation without an edit create no history. Rhythm and Properties retain their existing actions. The editor menu must not overlap an expanded dock on short phones. Keep the desktop toolbar and compact keypad behavior unchanged.

## Out of scope

No redesign of the global menu, new audio behavior, demo fixture in the app, dependencies, source schema, public APIs, CSS/theme overhaul, new font assets, telemetry, production access, merge, or deploy. Developer browser emulation can verify functionality, geometry, and focus. Native phone keyboards / physical-device timing remain an explicit separate check.
