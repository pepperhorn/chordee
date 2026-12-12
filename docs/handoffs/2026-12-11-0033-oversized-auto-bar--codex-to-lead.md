# Handoff: 0033 — Oversized Auto bar (codex → lead)

- **Date:** 2026-12-12
- **Type:** return
- **Ledger:** 0033 · [Dispatch and receiver ack](2026-12-11-0033-oversized-auto-bar--lead-to-codex.md) · [Operator decision](2026-12-12-0033-oversized-auto-bar-answers--lead-to-codex.md)
- **Outcome:** done, pending cross-model review
- **Branch:** `orch/0033-oversized-auto-bar` · **PR:** [#35](https://github.com/pepperhorn/chordee/pull/35)
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-c4ad73d8-1d53b94fda67982a` · **Preview port:** 5530
- **Compared main:** `c8c03bbb59fc443826ae8b396cdc86d7f9530946`
- **Implementation:** `9443daaad6dc7783ddec3a50a74f3d67d70633a0` · **Verified tree with snapshots:** `4a39fea6a3653e172144c0cb3e77e4e1ef7e79f2`

## Goal and scope

An oversized Full Auto system wraps its lyrics inside their beats, then fits its chord ink and preserves edit targets. At the 0.75× chord floor, the layout scales the whole system if its width still exceeds the available space. The previous measurement and blocker remain in branch commit `e7e6669`. Explicit counts, Compact and print keep their existing layout paths.

## Proof of done

Imported the three dense fixtures in Full Auto in Chromium 156.0.8078.4 at DPR 2 with touch enabled. The browser check maps Canvas ink bounds through SVG transforms to compare chords, lyrics and the following system. The check exits 1 on main, where all six 320 px and 390 px chord-gap assertions fail, and exits 0 on the candidate.

| Fixture | 320 px system scale | 320 px chord gap, main → candidate | 390 px chord squeeze | 390 px chord gap, main → candidate |
| --- | ---: | ---: | ---: | ---: |
| dense-chords | 0.88724× | −42.33 → 11.98 px | 0.94440× | −26.90 → 15.44 px |
| dense-both | 0.88724× | −42.33 → 11.98 px | 0.94440× | −26.90 → 15.44 px |
| dense-nashville | 0.89674× | −52.67 → 7.87 px | 0.96274× | −39.13 → 9.56 px |

- **Fit and height.** At 320 px the chord squeeze is 0.75× before uniform scaling. At 390 px each system is at 1×. The bar's lyric renders as four lines inside the beat in all six cases. The line-to-line lyric gap is at least 1.97 px, and the following system starts at least 10.72 px below the resized system. The six SVGs and scroll containers have zero horizontal overflow. At 320 px, Chords also fits at 90%, 100% and 110% Full Auto zoom.
- **Scale below 0.5.** After importing the Chords fixture, resize to 180 px. The row renders at 0.37353×, with 5.04 px of clearance between its chords and zero horizontal overflow. The unit test also exercises the floor at a 100 px layout width.
- **Editing.** Tap each of the two primary chords at 320 px in all three fixtures. Each tap selects the tapped slot and opens its inline input. Across six taps the largest centre offset is 0.132 px, the largest top offset is 1.012 px and the minimum computed font is 16 px. Enter writes `Dm7` or Nashville `2m7` to the selected second slot. Browser emulation verifies the computed size, with physical iOS device behavior pending.
- **Unit tests.** Cover Pretext wrapping with preserved spaces, full-size fit after wrapping, condensing before system scaling, scale and slot-coordinate math, and scaled height with an optional row. Astro, docs, PWA and all 380 Vitest tests passed after orch-deslop.
- **Parity.** 69 standard and Fine Romance cases pass at 0.00000 px difference against the refreshed baseline. Only `dense-{chords,both,nashville}` at 320 and 390 changed. Their bar assignments stay `1 / 2,3 / 4` at 320 and `1 / 2,3,4` at 390. Geometry changes are confined to the oversized row and the subsequent vertical offsets. Against a clean main archive, the optional-row runner matches all other 84 Full, Compact and print hashes and all 90 bar assignments. The existing 0031 review browser runner also passes, including Fixed 3/4 selection and input.
- **Print and PDFs.** All 30 print snapshots match exactly. Export Autumn Leaves and the meter study in both previews at a fixed 2026-12-11 00:00 UTC clock. Both PDF files match main byte for byte. The SHA-256 values are `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc` and `be659195527f75a0ac84dd4ecff36736322b8ccc73dd64930602429284d6b885`, respectively.

## Decisions made

- Keep the original Auto row assignment. For an oversized singleton, measure the centered chord ink in the rendered fonts. Use the longest unbreakable lyric word for its beat minimum and let Pretext lay out the lines at the allocated beat width. Move dynamics below the last lyric line and reserve the extra height on this system.
- Preserve equal subdivision slots. Pick the widest chord scale whose beat minimums fit. If the 0.75× minimum still exceeds the bar area, apply the ratio of available width to required width to the system group. Include the opening staff's left extension in the reserve so its ink stays inside the chart. At a width smaller than the opening reserves alone, fit the full system width from the left edge.
- Keep bar and beat geometry local to the SVG system. Store the rendered dimensions in the position map, scale optional-row height with its system, and anchor the inline input to the transformed SVG slot. Use layout zoom below 100% in Full Auto to avoid the unscaled CSS transform box creating horizontal scroll. Fixed-count zoom above fit remains ledger item S45.

## Files changed

- Layout and font inputs — `src/lib/layout/{engine,cache,types,optionalRow}.ts`, `src/lib/useChartLayout.ts`.
- SVG and input — `src/components/chord-chart/{BeatSlotGroup,ChartContainer,ChartSVG,ChordInput,ChordSymbol}.tsx`.
- Checks and snapshots — `src/lib/layout/{cache,screenPacking}.test.ts`, `src/lib/layout/parity/canvas-baseline.json`, `scripts/check-oversized-auto-bar.mjs`.
- Dispatch receiver ack and this return handoff.

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0033-r1/runner/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
node scripts/layout-parity/snapshot.mjs --print-only
node scripts/layout-parity/snapshot.mjs --romance --print-only
# Serve the candidate and a main archive on ports 5530 and 5531.
npm run dev -- --host 0.0.0.0 --port 5530
# Run these in another terminal with CHORDEE_BROWSER_MODULES set.
CHORDEE_BROWSER_ORIGIN=http://localhost:5531 node scripts/check-oversized-auto-bar.mjs
node scripts/check-oversized-auto-bar.mjs
node scripts/check-oversized-auto-bar.mjs --pdf
```

Local output is in `/tmp/chordee-0033-r1/`. Orch-deslop simplified the header anchor and lyric rendering and reviewed the tests and handoff prose before verification. GBrain's `projects/chordee` records the existing separation between screen and PDF layout and the 0.75× optional chord precedent. The dispatch and answers govern 0033.
