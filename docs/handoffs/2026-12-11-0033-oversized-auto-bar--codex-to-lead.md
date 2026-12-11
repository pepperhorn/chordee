# Handoff: 0033 — Oversized Auto bar (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0033 · [Dispatch and receiver ack](2026-12-11-0033-oversized-auto-bar--lead-to-codex.md)
- **Outcome:** blocked at the 0.75× floor
- **Branch:** `orch/0033-oversized-auto-bar`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-c4ad73d8-1d53b94fda67982a`
- **Base:** `d8e75d4d2e3ca90eb13147d1b8f8ed155f9a1481` · **Receiver ack:** `933394a`
- **Compared main:** `d2ecad677ba3c1b2f424febf3c660bd97acabb17` (only the ledger differs from the dispatch base)
- **Port:** 5530

## Goal and scope

Fit an oversized Full Auto bar on screen without chord or lyric overlap. The dispatch calls for wrapping within each beat, retaining existing minimum widths, then condensing chord ink no further than 0.75×. It says to stop if that floor cannot fit. Only the two handoffs changed. Explicit counts, Compact, print, PDF and editing code are untouched.

## Proof of done

Imported the three existing dense fixtures in the running Full Auto editor in Chromium 156.0.8078.4. Used 320 × 844 and 390 × 844 CSS px viewports at DPR 2 with mobile touch enabled. Blocked external requests and waited for local fonts. Measured rendered text ink with Canvas metrics in each SVG text element's computed font and mapped it with the element's screen transform. The same-font measurement includes the local sans-serif fallback for Nashville.

| Fixture | Chord gap, 320 px | Chord gap, 390 px | Beat width needed at 0.75× | Widest feasible scale at 320 px |
| --- | ---: | ---: | ---: | ---: |
| dense-chords | −42.33 px | −26.90 px | 247.28 px | 0.619× |
| dense-both (chord lane) | −42.33 px | −26.90 px | 247.28 px | 0.619× |
| dense-nashville | −52.67 px | −39.13 px | 243.69 px | 0.634× |

The beat area is 220.80 px at 320 px and 290.80 px at 390 px after padding, the opening signature and repeat-bar edges. The longest lyric word uses 51.78 px of ink, or 59.78 px with the lyric's current 8 px inset. Two empty beats add 24 px. The equal-width eighth-note slots in `engine.ts` use twice the widest centered chord box plus two 6 px slot allowances. In Chords and Both, that is `2 × (0.75 × 101 + 6) + 59.78 + 24 = 247.28 px`. At 320 px this is 26.48 px wider than the beat budget. Removing both the chord and lyric allowances would still require 227.28 px with equal slots. Unequal slots alone would still need 232.28 px at 0.75× with the existing allowances.

| Criterion | Result |
| --- | --- |
| No overlap or overflow | The nonnegative chord-gap assertion failed in all six base cases. The first lyric also reaches 331.41 px on the 320 px Chords and Both charts. There is no implementation candidate to pass the assertion. |
| Lyric wrap and height | Not implemented. The calculation already budgets only the longest word, so further wrapping at word boundaries cannot recover the missing width. |
| Condensing floor | Blocked. The 320 px Chords fixture alone would require 0.619× with the existing grid. No below-floor transform or synthetic candidate test was added. |
| Nothing else moves | 69 standard and Fine Romance snapshots and 30 print snapshots have zero drift. No parity cases changed. All 90 Full, Compact and print optional-row snapshots match the main archive. With both preview clocks set to 2026-12-11 00:00 UTC, the downloaded Autumn Leaves PDF (144,232 bytes) and meter-study PDF (231,347 bytes) match main byte for byte. |
| Editing still works | No slot geometry or editor code changed. Post-fix hit-testing could not be checked without a candidate. |

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
node scripts/layout-parity/snapshot.mjs --print-only
node scripts/layout-parity/snapshot.mjs --romance --print-only
npm run dev -- --host 0.0.0.0 --port 5530
```

Use `layoutFixtures()` in `src/lib/layout/parity/fixtures.ts` to generate the fixture JSON and import it from the mobile Editor menu. For bar 1, sum the first four beats' `.slot-hit-area` widths after subtracting the 4 px hit tolerance from each slot. Compare the right ink edge of the first symbol with the left edge of the second. Local probe, geometry JSONL, PDF comparisons and verification logs are in `/tmp/chordee-0033-proof/`. The current branch passes Astro, docs, PWA and all 374 Vitest tests. Orch-deslop found only handoff prose to tighten, with no source diff to clean.

## Open decision for lead

Keep the 0.75× floor and authorize a second chord tier for the oversized bar, or change the width policy. A second tier would preserve chord legibility without changing the lyric's beat or the whole chart's margins. It needs explicit scope for the layout types and chord rendering, not just lyric rendering. Do not treat a green docs-only draft as a fix.

## Known gotchas

GBrain's `projects/chordee` records the separate Pretext screen and PDF paths and the earlier 0.75× floor for optional chords. The dispatch remains the source of truth for this task. No GBrain write.
