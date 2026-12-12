# Handoff 0034 — Compact size slider (Codex → lead)

- **Date** 2026-12-12
- **Type** Return
- **Ledger** 0034. [Spec](../specs/0034-compact-size-slider.md) and [dispatch, plan and receiver acknowledgement](2026-12-12-0034-compact-size-slider--lead-to-codex.md)
- **Branch** `orch/0034-compact-size-slider`
- **Worktree** `/home/shaun/.t3/worktrees/chordee/t3-233cf470-24e144ff07d550e7`
- **PR** [Draft #36](https://github.com/pepperhorn/chordee/pull/36)
- **Base** Dispatch `12efa6f`. Browser comparison `e689282`. The subsequent main commits through `27cfb5e` change only ledger and dispatch docs.
- **Implementation** `629e08613df9a495e4fb91c1e20875fcb5d50519`
- **Outcome** Partial. The layout behavior is implemented. AC2 conflicts with the measured 390 px baseline.

## Goal and scope

Add a per-device Compact chord-size slider with 60–140% manual sizing and a 60–100% Auto range. Auto uses the existing Pretext packing and checks the cap, floor, and up to six midpoints. An oversized single bar scales its own row and position map. Full, print and PDF use their existing paths.

The diff contains the Compact toolbar and layout hook, the row-fit block in `compact.ts`, the Compact preference in `store.ts`, the new layout tests and chart fixture, the Compact browser runner, and the two handoffs. The supplied Ain’t Misbehavin’ fixture was copied byte for byte.

## Proof of done

Chromium 156.0.8078.4 used mobile emulation, touch and device scale factor 2. Browser evidence and fixed-clock PDF files are in `/tmp/chordee-0034-proof/{base-compact,candidate-compact,compact-0027}/` on the implementation host.

| Criterion | Result | Evidence |
|---|---|---|
| AC1 Auto | Pass, expected failure on base | Imported Ain’t Misbehavin’ at 390 and 412 px, entered Compact, and switched between Compact and Stock. The base packed A as `3+3+3+3+2+2` and C as `3+3+2` in all four cases. The candidate packed `4+4+4+4 / 4+4 / 4+4` with at least 4 px measured chord clearance to reporting precision and zero horizontal overflow. |
| AC2 cap | 390 px conflict. 412 px pass. | At 390 px the base uses 29 px roots and packs `3+3+2` in each Autumn Leaves section. Auto uses 27.37 px roots and packs `4+4` in each section. At 412 px the base already fits four per row, and both builds use 29 px roots with identical Compact SVG geometry. |
| AC3 manual and overflow | Pass, expected overflow on dense base fixture | At 320 px, End set Ain’t Misbehavin’ to 140% and produced 15 systems. Home set 60% and produced 10. Both had zero horizontal overflow and about 4 px minimum chord clearance. Auto restored the original layout. Resizing to 412 px repacked to eight systems and increased the root size. A separate replay put four altered slash chords in the opening bar. The base overflowed by 362 px at 100%. The candidate at 140% scaled that row to 0.357×, with 1.70 px minimum clearance and zero horizontal overflow. |
| AC4 persistence | Pass | Reload preserved 140% and Auto. Reimporting the same chart reproduced the layout in each saved setting. The base has no size preference. |
| AC5 accessibility | Pass in Chromium mobile emulation | The slider was located by the accessible name “Compact chord size”. Home and End reached both limits and updated the value text. Tab focused Auto, Enter reset it, and touch activated both the range and reset. Physical-device testing is pending. |
| AC6 regressions | Pass | Type, docs and PWA checks and 383 Vitest tests passed. The two standard parity runs matched 69 cases and 23,059 positions with zero drift. The optional-chord parity runner matched all 90 Full, Compact and print cases to the base. The existing Compact suite passed, including edit anchoring, read-only share fixtures, rhythm, spelling, lyrics, Wake Lock, and exact Full vs Compact PDF equality. Full SVG geometry matched the base. Fixed-clock Autumn Leaves PDFs matched via `cmp` with SHA-256 `f4bba3ee4af82346fa0acc72231d288be2f627704ee467bfdd34d7aa515196a2`. |

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test

# Set CHORDEE_BROWSER_MODULES to the Playwright 1.64.1 runner's node_modules.
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/compact-0027 \
  node scripts/check-compact-view.mjs --serve
```

Start the candidate dev server with `npm run dev -- --host 0.0.0.0 --port 5540`. Start a clean base checkout of `e689282` on port 5541 with the same command and port substituted. Run these from the candidate checkout.

```bash
CHORDEE_BROWSER_PORT=5541 CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/base-compact \
  node scripts/check-compact-view.mjs --size --baseline
CHORDEE_BROWSER_PORT=5540 CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/candidate-compact \
  CHORDEE_COMPACT_SIZE_BASELINE=/tmp/chordee-0034-proof/base-compact/evidence.json \
  node scripts/check-compact-view.mjs --size
cmp /tmp/chordee-0034-proof/{base-compact,candidate-compact}/autumn.pdf
```

The timing probe repeats 20 warm layouts across four widths. Autumn Leaves took 2 ms median and 7 ms maximum warm, with initial runs of 40 and 18 ms. Ain’t Misbehavin’ Stock took 5 ms median and 14 ms maximum warm, with initial runs of 6 and 14 ms. The timing includes layout computation and excludes React rendering and browser paint.

The orch-deslop pass removed a temporary layout variable and reused the browser runner’s import, export and context setup. The verification commands were rerun after cleanup.

## Decisions made

- Applied the approved Auto rule to Autumn Leaves at 390 px. The spec’s exact-parity example assumes the base already fits four bars there. The 412 px check covers the cap with a baseline that satisfies that assumption.
- Used the same SVG row transform as Full Auto for oversized rows, with the origin at the Compact left inset. The whole oversized row scales, including its signature, lyrics and rhythm.
- Set the slider thumb at the 100% manual reference in Auto. The value text reports Auto until the slider sets a fixed size.
- The existing glyph-specific replay uses manual 100% where it asserts the original 29 px root size and fixed gaps. The new size replay starts in Auto.
- GBrain `[default:projects/chordee]` records Pretext measurement, late-font cache invalidation, and the established Full Auto row-fit policy.

## Open question

AC2 needs a lead decision. Exact parity at 390 px requires preserving three-bar rows there. Four-bar Auto and exact 390 px parity cannot both hold for the measured baseline.
