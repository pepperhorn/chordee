# Handoff: 0013 — Petaluma keypad accidentals (lead → Codex)

- **Date:** 2026-12-08
- **Type:** quick · **Ledger:** 0013
- **Branch:** `orch/0013-petaluma-keypad-accidentals` · **Worktree:** created by T3
- **Base commit:** `1cf77238455823b1ccee414ff614e772980e3ed8`
- **Port:** 5330 · **Status:** closed

## Goal

The operator wants the chord keypad's natural, sharp, and flat keys to use the same Petaluma notation glyphs as the score. `TouchControls` currently renders `♮`, `#`, and `b` as UI text. This rendering predates the recent root-edit fix. Reuse `ACCIDENTAL_GLYPHS` from `src/lib/keySignature.ts`, as used by `ClefKeySignature.tsx`, with the already-loaded Petaluma family. GBrain context: `projects/chordee` (prior root and accidental behavior, PR #14).

## Files you own

- `src/components/chord-chart/TouchControls.tsx` and the affected locator and glyph assertions in `scripts/check-editor-browser.mjs`, plus your ack and return handoffs.
- No other UI redesign, notation rendering or stored-symbol changes, desktop typed input changes, new font asset, dependencies, live account calls, or deployment.

## Acceptance criteria

- Natural, sharp, and flat use the score's SMuFL characters in loaded Petaluma (`U+E261`, `U+E262`, `U+E260`, respectively), rather than fallback text. Center and size the glyphs legibly without shrinking the existing hit targets. This applies anywhere the shared keypad is shown, including compact mode.
- Accessible button names are Natural, Sharp, and Flat. The decorative glyph does not become the spoken label. Pressed and disabled states still work, including in read-only. The model continues to receive the same natural/`#`/`b` values and Undo behavior is unchanged.

## Verify with

Use Node 22.23.5 and plain `npm ci`. Run `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, then the existing local `scripts/check-editor-browser.mjs` suite. In its 390×844 root-edit fixture, assert the three names and glyphs, computed Petaluma family and loaded face, then replay the existing accidental and Undo sequence. Assert that the glyph/font check detects the broken base or equivalent local artifact with old labels. Capture the displayed keys at phone size if useful. No production or real-account writes. Run `orch-deslop`, reverify, and return exact-head evidence in a feature draft PR.

## Receiver ack

Codex (gpt-6.2-sol, high), 2026-12-08. I will reuse the score's Petaluma glyphs for Natural, Sharp, and Flat in the shared keypad without changing hit targets, chord spelling, or Undo. I will verify the rendered keys and edit sequence with the local browser fixture, confirm the regression fails against the old labels, and open a draft PR. No scope questions.
