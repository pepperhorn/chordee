# Handoff: 0013 — Petaluma keypad accidentals (Codex → lead)

- Date: 2026-12-08 · Type: return · Ledger: 0013
- Dispatch: [0013 lead → Codex](2026-12-08-0013-petaluma-keypad-accidentals--lead-to-codex.md)
- Branch: `orch/0013-petaluma-keypad-accidentals` · Base: `550bf6f95d5c091e06a9682d5081304d4fd6e486`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-dfb2c779-cab4a7ebfb166ca1` · Port: `5330`
- Implementer: Codex `gpt-6.2-sol` (high)

## Goal and scope

Make the keypad's natural, sharp, and flat keys match the score's Petaluma glyphs. Only `TouchControls.tsx`, the affected browser checks in `check-editor-browser.mjs`, and the two handoffs changed. No changes to typed entry, score rendering, stored chord spelling, layout, font assets, or dependencies.

## Proof of done

- On the 390×844 root-edit fixture at device scale 2, the keys displayed Natural U+E261, Sharp U+E262, and Flat U+E260 with a loaded `Petaluma` face and a computed `Petaluma, serif` family. The glyphs were 24px and each unobstructed hit target measured 50×44 CSS px. The desktop Tools tab used the same glyphs and face at 20px in compact mode.
- The accessibility locators found each key by name while its glyph span was hidden from assistive technology. The mobile fixture confirmed the correct single pressed key through the edit and Undo sequence. All three accidentals were disabled before a root was chosen and on the unsigned local share fixture.
- A tap on G changed `Ebmaj7b9` to `Gmaj7b9` and one Undo restored `Ebmaj7b9`. Sharp, Flat, and Natural produced `G#`, `Gb`, and `G` with the original quality and extension. Undo restored each prior spelling. Repeating the active key did not add an Undo entry. JSON export preserved slash, Nashville, bass, extension, and rhythm fields while changing only the expected root strings.
- The actual dispatch-base app build failed the new mobile glyph assertion with `♮`, `#`, `b`. Only the browser test was changed for that run. See `/tmp/chordee-0013-base-browser.log`.

## Verification

Node 22.23.5, plain `npm ci`, Playwright 1.64.1 and Chromium 156.0.8078.4. The first candidate passed typechecking, all seven rendered docs article links, the PWA artifact check, all 80 unit tests, and the full browser suite. `orch-deslop` consolidated the repeated accidental expectations and used the same known names to check the empty-slot guard for all three buttons.

```bash
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES=/tmp/chordee-0013-runner.tMvXZD/node_modules \
CHORDEE_BROWSER_PROOF=/tmp/chordee-0013-final-browser \
CHORDEE_BROWSER_PORT=5330 node scripts/check-editor-browser.mjs
```

Use `/tmp/chordee-0013-verified-head.txt` to match the final rerun to the exact draft PR head. Browser evidence and the phone screenshot are in `/tmp/chordee-0013-final-browser/` (`browser-evidence.json`, `mobile-accidental-keys.png`). The browser runner uses local fixtures and blocks external requests.

## Decisions and follow-ups

- Reused `ACCIDENTAL_GLYPHS` and the existing `font-petaluma` utility. The button label and decorative glyph are separate from the unchanged values passed to the handler (`""`, `"#"`, `"b"`).
- GBrain `[default:projects/chordee]` records PR #14's 390px baseline for written-root edits, no-op taps, field preservation, and Undo. No GBrain write by the implementer.
- Implementation is done at code commit `f090e667733b4dce0c34915c466b58125e75f364` plus this handoff. The draft PR links back here. Hosted CI and independent review remain with the lead. No physical-device test, production test, deployment, or live writes.
