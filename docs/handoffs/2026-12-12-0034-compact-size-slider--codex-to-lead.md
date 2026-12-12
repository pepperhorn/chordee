# Handoff 0034 — Compact size slider (Codex → lead)

- **Date** 2026-12-12
- **Type** Return
- **Ledger** 0034. [Spec](../specs/0034-compact-size-slider.md) and [dispatch, plan and receiver acknowledgement](2026-12-12-0034-compact-size-slider--lead-to-codex.md)
- **Branch** `orch/0034-compact-size-slider`
- **Worktree** `/home/shaun/.t3/worktrees/chordee/t3-233cf470-24e144ff07d550e7`
- **PR** [Draft #36](https://github.com/pepperhorn/chordee/pull/36)
- **Base** Dispatch `12efa6f`. Browser comparison `e689282`. Merged `origin/main` at `c0af81d`, which includes the AC2 amendment at `0730f16`. The commits after the browser comparison change only project docs.
- **Implementation** `629e086`. Review fix `7041add37bcf38299d420cffd76124bbc33c9515`.
- **Outcome** Done for independent re-review. The mixed-section regression and amended AC2 pass.

## Goal and scope

Add a per-device Compact chord-size slider with 60–140% manual sizing and a 60–100% Auto range. Auto uses the existing Pretext packing and checks the cap, floor, and up to six midpoints. A section fits when its row count equals the minimum at four bars per row. An oversized single bar scales its own row and position map. Full, print and PDF use their existing paths.

The diff contains the Compact toolbar and layout hook, the row-fit block in `compact.ts`, the Compact preference in `store.ts`, the new layout tests and chart fixture, the Compact browser runner, and the two handoffs. The supplied Ain’t Misbehavin’ fixture was copied byte for byte.

## Proof of done

Chromium 156.0.8078.4 used mobile emulation, touch and device scale factor 2. Browser evidence and fixed-clock PDF files are in `/tmp/chordee-0034-proof/{base-compact,r2-candidate,r2-compact-0027}/` on the implementation host.

| Criterion | Result | Evidence |
|---|---|---|
| AC1 Auto | Pass, expected failure on base | Imported Ain’t Misbehavin’ at 390 and 412 px, entered Compact, and switched between Compact and Stock. The base packed A as `3+3+3+3+2+2` and C as `3+3+2` in all four cases. The candidate packed `4+4+4+4 / 4+4 / 4+4` with at least 4 px measured chord clearance to reporting precision and zero horizontal overflow. |
| AC2 cap | Pass as amended | At 390 px the base uses 29 px roots and packs `3+3+2` in each Autumn Leaves section. Auto uses 27.37 px roots and packs `4+4` in each section. At 412 px the base already fits four per row, and both builds use 29 px roots with identical Compact SVG geometry. |
| AC3 manual and overflow | Pass, expected overflow on dense base fixture | At 320 px, End set Ain’t Misbehavin’ to 140% and produced 15 systems. Home set 60% and produced 10. Both had zero horizontal overflow and about 4 px minimum chord clearance. Auto restored the original layout. Resizing to 412 px repacked to eight systems and increased the root size. A separate replay put four altered slash chords in the opening bar. The base overflowed by 362 px at 100%. The candidate at 140% scaled that row to 0.357×, with 1.70 px minimum clearance and zero horizontal overflow. |
| AC4 persistence | Pass | Reload preserved 140% and Auto. Reimporting the same chart reproduced the layout in each saved setting. The base has no size preference. |
| AC5 accessibility | Pass in Chromium mobile emulation | The slider was located by the accessible name “Compact chord size”. Home and End reached both limits and updated the value text. Tab focused Auto, Enter reset it, and touch activated both the range and reset. Physical-device testing is pending. |
| AC6 regressions | Pass | Type, docs and PWA checks and 385 Vitest tests passed. The two standard parity runs matched 69 cases and 23,059 positions with zero drift. The optional-chord parity runner matched all 90 Full, Compact and print cases to the base. The existing Compact suite passed, including edit anchoring, read-only share fixtures, rhythm, spelling, lyrics, Wake Lock, and exact Full vs Compact PDF equality. Full SVG geometry matched the base. Fixed-clock Autumn Leaves PDFs matched via `cmp` with SHA-256 `f4bba3ee4af82346fa0acc72231d288be2f627704ee467bfdd34d7aa515196a2`. |
| Review r1 mixed sections | Pass, expected failure on `ac46ce2` | In a clean archive of the reviewed head with only the new unit tests copied in, 16-, 6- and 10-bar sections chose the 18 px floor at both 800 and 470 px. The fix chooses 30 and 26.625 px respectively, matching the 16-bar-only chart. The browser replay subdivides Ain’t Misbehavin’ into sections of 16, 6 and 10 bars. At 390 and 412 px it matches the 16-bar-only size at 20.48 and 21.93 px, with rows `4+4+4+4 / 3+3 / 4+3+3`, about 4 px minimum chord clearance and zero horizontal overflow. |

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test

# Set CHORDEE_BROWSER_MODULES to the Playwright 1.64.1 runner's node_modules.
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/r2-compact-0027 \
  node scripts/check-compact-view.mjs --serve
```

Start the candidate dev server with `npm run dev -- --host 0.0.0.0 --port 5540`. Start a clean base checkout of `e689282` on port 5541 with the same command and port substituted. Run these from the candidate checkout.

```bash
CHORDEE_BROWSER_PORT=5541 CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/base-compact \
  node scripts/check-compact-view.mjs --size --baseline
CHORDEE_BROWSER_PORT=5540 CHORDEE_BROWSER_PROOF=/tmp/chordee-0034-proof/r2-candidate \
  CHORDEE_COMPACT_SIZE_BASELINE=/tmp/chordee-0034-proof/base-compact/evidence.json \
  node scripts/check-compact-view.mjs --size
cmp /tmp/chordee-0034-proof/{base-compact,r2-candidate}/autumn.pdf
```

The r2 timing probe repeats 20 warm layouts across four widths. Autumn Leaves took 1.5 ms median and 7 ms maximum warm, with initial runs of 19 and 15 ms. Ain’t Misbehavin’ Stock took 7.5 ms median and 28 ms maximum warm, with initial runs of 13 and 22 ms. The timing includes layout computation and excludes React rendering and browser paint.

The review fix reuses the existing balanced packer and browser runner. The orch-deslop pass checked the diff and handoff before rerunning verification.

## Decisions made

- Applied the lead’s row-count decision to all sections. Auto checks `ceil(bar count / 4)` rows per section and still treats a row that needed scaling as a failed probe. The balanced packer chooses each row’s bar count.
- Used the amended AC2 baseline at 412 px, where the pre-feature layout already fits four. At 390 px Auto repacks Autumn Leaves into four-bar rows.
- Used the same SVG row transform as Full Auto for oversized rows, with the origin at the Compact left inset. The whole oversized row scales, including its signature, lyrics and rhythm.
- Set the slider thumb at the 100% manual reference in Auto. The value text reports Auto until the slider sets a fixed size.
- The existing glyph-specific replay uses manual 100% where it asserts the original 29 px root size and fixed gaps. The new size replay starts in Auto.
- GBrain `[default:projects/chordee]` records Pretext measurement, late-font cache invalidation, and the established Full Auto row-fit policy.

## Review

The second round addresses the mixed-section blocker in the [first review](https://github.com/pepperhorn/chordee/pull/36#pullrequestreview-6309587870). The relative imports keep the layout hook runnable in the existing Vitest configuration.
