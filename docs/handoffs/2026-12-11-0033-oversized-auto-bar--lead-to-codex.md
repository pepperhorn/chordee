# Handoff: 0033 — Oversized Auto bar overlaps chords (lead → codex)

- **Date:** 2026-12-11
- **Type:** quick (S/M, no separate spec; this handoff is the brief)
- **Ledger:** 0033 (from suggestion S40)
- **Branch:** orch/0033-oversized-auto-bar · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff
- **Port (if running a server):** 5530
- **Status:** open

## Goal

On screen in Full view with bars per line set to **Auto**, a bar whose minimum width is wider than the whole row (`barLine[0].minWidth > barArea`) still overlaps its chords. This happens on `main` today; 0031 left it alone ([0031 r2, suggestion 1](https://github.com/pepperhorn/chordee/pull/32#pullrequestreview-6295002982)). The parity fixture `dense-chords` reproduces it: at 320 px the overlap is about 42 px, at 390 px about 27 px. Bar 1 has two eighth-note chords (`Bb7(b9#11)/Ab`, `Ebm(maj7)`) and the lyric "When the evening falls".

The fix: such a bar never draws overlapping chord or lyric ink, and it never overflows the chart width.

Read first: `CLAUDE.md` ("Pretext API Notes"), `docs/specs/0031-bars-per-line.md`, `docs/plans/0031-bars-per-line.md` ("Pretext is the point"). The relevant code is `src/lib/layout/engine.ts:509-580`, where the comment "Keep the legacy compression for an oversized Auto bar" sets `useMinimums` false and squeezes beats proportionally.

## Lead decisions

Apply these in order, only to the oversized Auto bar's row on screen:

1. **Wrap the lyric first.** When a beat's lyric is what makes the bar too wide, break that lyric over several lines inside its beat width. Use Pretext (`prepareWithSegments` with `whiteSpace: "pre-wrap"` and its line-layout API; check `node_modules/@chenglou/pretext` for the exact calls) and don't hand-roll a breaker. Recompute the beat minimum using the chord width and the lyric's longest unbreakable word, not the full lyric width. The system grows taller by the extra lyric lines, on that system only.
2. **Then use minimum widths.** With lyrics wrapped, if the chord minimums fit in `barArea`, run `distributeWithMinimums` for that row as other rows do, so no chord ink overlaps.
3. **Last resort: condense the chords.** If the chord minimums alone still exceed `barArea`, condense that bar's chord glyphs horizontally (scaleX) just enough to fit, never below **0.75×** (the floor 0025 uses for optional chords). If even 0.75× doesn't fit, don't overflow and don't overlap silently. Stop and report it as `blocked` with measurements.

Rows that aren't oversized, explicit bars-per-line counts (0031), Compact view, and **print/PDF** must not change. Print has its own path, so leave it alone.

## Files you own

- `src/lib/layout/engine.ts`, only the oversized Auto-bar path and the lyric measurement it needs
- `src/lib/layout/cache.ts`, only if you need a cached Pretext lyric-wrap helper
- the lyric rendering component under `src/components/chord-chart/`, only to draw wrapped lyric lines; find it via the `lyric` field of `LayoutBeat`
- tests: `src/lib/layout/*.test.ts` and a parity fixture or browser assertion
- your ack in this file and your return handoff `docs/handoffs/2026-12-11-0033-oversized-auto-bar--codex-to-lead.md`

If you need anything else, stop and say so in your return handoff.

## Acceptance criteria

- [ ] **No overlap or overflow:** on `dense-chords`, `dense-both` and `dense-nashville` at 320 and 390 px in Full Auto, no chord ink overlaps another chord's ink or the next beat, lyric lines don't overlap each other or the next beat's lyric, and nothing overflows the chart width. The assertion fails on the base and passes on your head.
- [ ] **Lyric wrap and height:** the bar 1 lyric wraps inside its beat, the system's height grows to fit it, and the next system or section header doesn't overlap.
- [ ] **Condensing floor:** any chord condensing stays at 0.75× or wider. A unit test covers a synthetic bar that forces the condense path.
- [ ] **Nothing else moves:** parity holds for every case that doesn't contain an oversized Auto bar (`scripts/layout-parity/`), and you list any case that does change and why. Explicit counts, Compact and print are untouched, and fixed-clock PDFs are byte-identical to `main`.
- [ ] **Editing still works:** chord input and hit-testing land on the right slot in the oversized bar.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Also run the parity runner in `scripts/layout-parity/` and exercise the fixture on a dev server (`--host 0.0.0.0 --port 5530`).

## Receiver ack

I will change only a Full-screen Auto row whose lone bar exceeds its available width. I will wrap lyrics with Pretext, distribute beat minimums, and condense chords only as needed down to 0.75×. If the floor cannot fit, I will report the measured blocker. I will compare the dense fixtures against the base at 320 and 390 px, exercise slot selection and editing, and check parity and fixed-clock PDFs for unaffected layouts. Explicit counts, Compact, print and PDF are out of scope.
