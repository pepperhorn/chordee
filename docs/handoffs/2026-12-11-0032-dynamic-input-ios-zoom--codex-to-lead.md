# Handoff: 0032 — Dynamic input iOS focus zoom (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0032 (quick) · [Dispatch and receiver ack](2026-12-11-0032-dynamic-input-ios-zoom--lead-to-codex.md)
- **PR:** [#33](https://github.com/pepperhorn/chordee/pull/33)
- **Branch:** `orch/0032-dynamic-input-ios-zoom`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-84bb8447-bf5b2ab3c577438c`
- **Base:** `1f2f065cbf35dfd25f7d2d7562005edbaa93a9c8`
- **Initial tested candidate:** `c5c7a369c31f0eacf8d570b879ae5f2cb6b692d8`
- **R1 tested candidate:** `a0bcd6f37cd93d788adfef9b4c66ab56b69c6787`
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

## Review round 1

[Review r1](https://github.com/pepperhorn/chordee/pull/33#pullrequestreview-6295773199) found that the fixed `h-6` left a 22 px content box at every font size. Removed the fixed height so the input follows its line height. Kept the width, focus font floor, and key handlers unchanged.

Ran the updated browser script against builds of the reviewed SHA `58194dfb6d3a4131ca4b33ffb156833367e6d850` and the r1 candidate in the same 390 × 844 touch Chromium environment. In Auto layout, set Overall size and Dynamic size to 2X-Large and reopened the first marking. The script checks `scrollHeight <= clientHeight` and `lineHeight <= clientHeight`. Chromium reported equal scroll and client heights even on the clipped field, so the line-height bound is needed.

| Check | Result |
| --- | --- |
| New clipping regression on the reviewed SHA | Fail, exit 1. The field reported scroll height 22, client height 22, and line height 48 px. |
| New clipping and alignment checks on the r1 candidate | Pass. Both heights were 58 px around a 48 px line. The field’s top-left was (−0.012, 0.000) CSS px from the marking. A separate DPR 2 screenshot probe of the visible `p` found zero vertical ink shift and horizontal ink edges within 2 px. |
| Original focus regression and keyboard checks | The updated script still fails at 12 px on the dispatch base. On the r1 candidate, the field computes to 16 px at both default scales, aligns within 0.02 px on both axes, and passes Enter commit and Escape cancel. |

After orch-deslop, Astro check reported zero errors and zero warnings. The docs and PWA checks passed, along with all 349 tests. R1 logs are in `/tmp/chordee-0032-r1-proof.m5sNVQ/`. The reviewed-SHA failure is in `/tmp/chordee-0032-r1-base.lSjQ28/browser.log`.

## Known gotchas and follow-ups

GBrain’s `default:projects/chordee` records Node 22 and the local verification workflow. Chromium checks the font-size condition and layout, but does not reproduce iOS Safari’s focus zoom. No physical iPhone or Safari run. No open implementation questions.
