# Handoff: 0031 — Bars per line (codex → lead)

- Date: 2026-12-11
- Type: return
- Ledger: 0031
- Outcome: done
- [Spec](../specs/0031-bars-per-line.md) · [Plan](../plans/0031-bars-per-line.md) · [Dispatch](2026-12-11-0031-bars-per-line--lead-to-codex.md)
- Branch: `orch/0031-bars-per-line`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-2673c572-2b0deee82fa34f02`
- Dispatch base: `9721cb5eb3545b435a286b6cfa7660bc97c240d9`
- Tested candidate: `4a282c6cfc2fbe97ce3246e00b583dde67da2c25`. The return commit adds this document only.
- Tested main: `28eddbd915ce824f15946c902fc562e1161fbd10`. The newer local main `aa677f314eff4b761f9fb479714839b2432b1056` differs only in docs.

## Goal and scope

Full honours fixed counts and scales the whole score when the widest row needs it. Full Auto and Compact fit and balance sections without shrinking text. Screen section headers and inline meters use the actual bar geometry. The diff stays within layout, chart components, `useChartLayout.ts`, browser checks, parity fixtures and the two handoffs. Print breaking, `pdfPages.ts`, chord formatting, schema and dependencies are unchanged.

## Proof of done

Each candidate row below was tested at `4a282c6` on Ubuntu 24.04.5 x86-64, Node 22.23.5 and Chromium 156.0.8078.4. Browser checks used the running candidate and main previews at ports 5510 and 5511, with DPR 2 and touch emulation below 768 CSS px. The local proof directory is `/tmp/chordee-0031-proof/`.

| Criterion | Result and evidence |
|---|---|
| AC1 — Full fixed at 390 px | Pass. Tap the title, open Layout, choose Fixed, enter 3, then collapse Properties. Repeat for 4. Both sections show 3+3+2 at scale 0.76531 and 4+4 at scale 0.64187. The smallest measured chord gap was 13.78 px at 3 and 11.55 px at 4. Both had positive chord-to-barline clearance and zero horizontal overflow. At each count, tap Cm7, Bbmaj7 and F7. In all six taps the slot, input value and input anchor matched the chord. Horizontal centres differed by less than 0.02 px and the input top was 2.00–2.02 px above the chord, as intended. Arrow Right then selected the next slot. See `full-fixed-{3,4}-390.png`, `full-fixed-{3,4}-tap-390.png` and `browser-evidence.json`. |
| AC2 — Full Auto at 390 and 1280 px | Pass. Open Autumn Leaves in Full Auto. At 390 px, A was 2+2+2+2 on both builds. B changed from 2+2+2+2 on main to 3+2+3 on the candidate. Neither section has a single-bar row. At 1280 px both builds show 4+4 in both sections. The measured SVG scale is 1 at both widths. The desktop browser viewport is 1280 px, with a 1240 px chart area after collapsing Properties. The parity runner separately tests a 1280 px layout area. |
| AC3 — Compact at 360 px | Pass. Set Full to Fixed 1, switch to Compact, then choose Stock and Compact from Chord symbols. For A Fine Romance, import the fixture in Full and repeat. Compact ignored the fixed count. All 16 Autumn Leaves and 32 A Fine Romance bars are present, with balanced rows and no opening singletons. The table below lists every section and the minimum measured SVG chord-ink gap. All gaps exceed 4 px. See the four `candidate-*-360.png` screenshots and `browser-evidence.json`. |
| AC4 — Print and PDF | Pass. Both `--print-only` runs match all 30 assignments and 10,676 numeric positions at 0.00000 px drift. In the running editor, open Export PDF and download Autumn Leaves and the meter study with the clock fixed to 2026-12-11 00:00:00 UTC. Both files match main byte for byte with `cmp`. The one-page Autumn Leaves SHA-256 is `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`. The two-page meter study SHA-256 is `be659195527f75a0ac84dd4ecff36736322b8ccc73dd64930602429284d6b885`. See `parity-final.log` and the PDFs. |
| AC4 — Deliberately broken print fixture | Expected fail observed. In an archive of `4a282c6`, replace the body of `breakPrintLines` with `return breakIntoLines(bars, { ...config, measuresPerLine: "auto" }).lines`. `node scripts/layout-parity/snapshot.mjs --print-only` exits 1 on `sample/print line assignment`. Expected A 3+4+1, observed 3+3+2. The override exists only in the disposable archive. The unmodified candidate passed both print suites. See `broken-print.log` and `parity-final.log`. |
| AC5 — Screen baselines | Pass. Commit `4a282c6` contains only the re-recorded screen baselines and the [before and after assignments](../../scripts/layout-parity/0031-screen-assignments.md). Every 1280 px fixture that had four-bar rows keeps the same bars on those rows. The 1280 px sample has unchanged existing numeric positions. It gains explicit opening-signature anchors. Dense fixtures change meter and downstream positions for S39. The final standard and A Fine Romance runs match all 69 cases with 0.00000 px maximum drift. The print snapshots were preserved. |
| S38 — Header with an opening time signature in a changed key | Pass. Import the meter study, collapse Properties, and compare the Bridge header anchor with its first SVG barline at 1280 px. In A-flat with an opening 3/4, the header starts 25 px left of the barline on main and aligns to 0.00 px on the candidate. |
| S39 — Mid-line meter and previous slash | Pass. Resize the meter study to 768 px. Compare bar 2's 3/4 SVG bounds with the last slash of bar 1 on the same row. Main overlaps by 8.76 px. The candidate clears it by 29.67 px. See `main-meter-768.png`, `candidate-meter-768.png` and `browser-evidence.json`. |

Compact row counts and minimum intra-bar gap at 360 CSS px:

| Chart and style | Main rows by section | Candidate rows by section | Candidate gap |
|---|---|---|---:|
| Autumn Leaves, Stock | 2+3+2+1 / 3+2+3 | 2+2+2+2 / 2+2+2+2 | 11.06 px |
| Autumn Leaves, Compact | 3+3+2 / 3+3+2 | 3+3+2 / 3+3+2 | 6.29 px |
| A Fine Romance, Stock | 3+4+1 / 4+4 / 4+4 / 3+3+2 | 3+3+2 / 4+4 / 4+4 / 3+3+2 | 5.00 px |
| A Fine Romance, Compact | 4+4 / 4+4 / 4+4 / 4+4 | 4+4 / 4+4 / 4+4 / 4+4 | 5.00 px |

## Verification

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
node scripts/layout-parity/snapshot.mjs --print-only
node scripts/layout-parity/snapshot.mjs --romance --print-only
# Run candidate and a clean main archive on ports 5510 and 5511 with --host 0.0.0.0.
CHORDEE_BROWSER_PROOF=/tmp/chordee-0031-proof node scripts/check-bars-per-line.mjs
```

After `orch-deslop`, the fresh install, type check, docs and PWA checks, all 347 tests, parity and the browser replay passed. Cleanup removed mock-only code in the tie tests and simplified the packing comparison and opening-meter branch. The diff and ownership checks passed.

## Decisions made

- The section packer avoids singletons when a fitting partition exists. Full Auto then prefers fewer rows and more even counts. Compact also prefers staying at its fallback count once a row tightens. A genuinely oversized bar can still take a row by itself without shrinking Auto or Compact text.
- Explicit counts use Pretext to group bars and measure the widest required row. The SVG viewBox applies the scale once. HTML inputs take their anchors from the rendered SVG or map layout coordinates through the same scale. On mobile the scaled chord input opens over its slot without taking focus from the mobile dock.
- GBrain context: `projects/chordee` records the Pretext SVG path and separate PDF export. Repo docs govern this change. No GBrain write.

## Follow-ups

No open implementation questions. Native phone and Safari were not run. Hosted CI and the cross-model review remain with the lead.
