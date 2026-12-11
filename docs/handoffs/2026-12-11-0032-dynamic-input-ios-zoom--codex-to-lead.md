# Handoff: 0032 — Dynamic input iOS focus zoom (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0032 (quick) · [Dispatch and receiver ack](2026-12-11-0032-dynamic-input-ios-zoom--lead-to-codex.md)
- **Branch:** `orch/0032-dynamic-input-ios-zoom`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-84bb8447-bf5b2ab3c577438c`
- **Base:** `1f2f065cbf35dfd25f7d2d7562005edbaa93a9c8`
- **Tested candidate:** `c5c7a369c31f0eacf8d570b879ae5f2cb6b692d8`
- **Port:** 5520 · **Outcome:** done

## Goal and scope

Keep the dynamic input at a computed 16 px or more while matching the rendered marking. The change is limited to `src/components/chord-chart/DynamicInput.tsx`, `scripts/check-dynamic-input.mjs`, and the two handoffs. No changes to chart rendering, layout, other editors, or chart data contracts.

## Proof of done

Built both SHAs locally on Linux/WSL2 with Node 22.23.5. Ran the same browser script against each served build. Playwright 1.64.1 used Chromium 156.0.8078.4 at 390 × 844 CSS px, DPR 2, with mobile and touch enabled and external requests blocked.

| Criterion | Check and observed result |
| --- | --- |
| Focused input computes to at least 16 px | On the base, switch Autumn Leaves to Rhythm mode, tap the first chord, and press E. The focused field fails with `Focused dynamic input must be at least 16 px, got 12 px` (exit 1). On the candidate, it computes to 16 px on an unmarked beat and on an existing marking at both scales. |
| Text box aligns within 2 px at natural and fixed-count scales | On the candidate, add `mf` and reopen the marking. At scale 1 the field is (−0.006, 0.000) px from the SVG marking’s top-left, with both visual fonts at 12 px. Set Layout to Fixed, four measures per line, and reopen the marking at measured scale 0.668264. The offset is (−0.014, −0.005) px and both visual fonts are 8.019 px. |
| Enter commits and Escape cancels | On the candidate, type `ff` at scale 1 and `p` at fixed scale. Enter closes the field and renders the typed value. Reopen, confirm the committed value, type `pp`, and press Escape. In both layouts the field closes and the committed marking stays visible. |

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
# In one terminal, serve the built editor.
CHORDEE_BROWSER_PORT=5520 node scripts/check-editor-browser.mjs --serve
# In another, point CHORDEE_BROWSER_MODULES at the Playwright 1.64.1 node_modules.
node scripts/check-dynamic-input.mjs
```

Run the candidate script against a separate build of the base to reproduce the 12 px failure. After orch-deslop, Astro check, the docs build and seven article links, PWA artifacts, and all 349 Vitest tests passed. Local evidence is in `/tmp/chordee-0032-proof.Cjfw4d/` (`browser-base.log`, `browser-candidate.log`, `verify.log`).

## Decisions made

Use ChordInput’s computed size floor and transform. Measure the selected SVG marking in the chart’s zoom wrapper so the overlay follows the rendered position. Keep the old slot-relative anchor when no marking is visible. Keep the existing keyboard and blur handlers.

## Known gotchas and follow-ups

GBrain’s `default:projects/chordee` records Node 22 and the local verification workflow. Chromium checks the font-size condition and layout, but does not reproduce iOS Safari’s focus zoom. No physical iPhone or Safari run. No open implementation questions.
