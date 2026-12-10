# 0028 — Route layout through Pretext (Codex → lead)

- Date: 2026-12-11
- Type: return
- Ledger: 0028 · [Spec](../specs/0028-pretext-layout.md) · [Plan T1](../plans/0028-pretext-layout.md) · [Dispatch](2026-12-11-0028-pretext-layout--lead-to-codex.md)
- Branch: `orch/0028-pretext-layout`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-6c28df21-4c90b1f417be62dc`
- PR: [Draft for this branch](https://github.com/pepperhorn/chordee/pulls?q=is%3Apr+head%3Aorch%2F0028-pretext-layout), opened after this handoff is committed
- Base: `455a01d5dd9d8b6650730493d744a80db176309d`
- Tested commit: `c44f27267152a773587784cf38f830e55a577fc2`
- Outcome: **blocked**

## Goal and scope

Use Pretext 1.0.0 for layout measurement and screen and print line breaking while preserving line assignment and positions within 0.5 px. The dispatch owns the Pretext dependency, `src/lib/layout/**`, test setup if needed, and the two task handoffs. Compact view, PDF composition, renderer changes, and spec edits are out of scope.

This branch changes only the handoffs and layout tests. It adds a Chromium baseline and a spike runner. No engine, renderer, font code, dependency, or lockfile changed. PR #27 was already in the pinned base. The branch is based on newer docs-only main at `770eb07`. The capture at `c1bce9e` used runtime and dependency files identical to `455a01d`. The standalone baseline commit is `8f10b2a`.

## Proof of done

Browser evidence below used `c44f27267152a773587784cf38f830e55a577fc2`, Ubuntu 24.04.5 on WSL2, Node 22.23.5, Playwright 1.64.1, and headless Chromium 156.0.8078.4. The harness loaded Petaluma, PetalumaScript, and PetalumaText from the checkout. The baseline and spike ran in a routed local page, with no editor server or remote requests.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| Plan step 1 | Pass | [Canvas baseline](../../src/lib/layout/parity/canvas-baseline.json) captured before any engine change and committed separately at `8f10b2a`. |
| Plan step 2a | **Fail for the required print width** | [Spike](../../src/lib/layout/parity/pretext-spike.mjs) compared 23 screen and 38 print string/font cases across Chords, Both, and Nashville. Pretext matched all Canvas advance widths within 0.5 px. The current print measurer uses ink bounds when they exceed advance. With `italic 12px PetalumaText`, `mf` is 15.33203125 px in print and 12 px in Pretext, a 3.33203125 px difference. This was the only mismatch over 0.5 px. |
| Plan step 2b | Pass | Five boxes of widths `[30, 30, 110, 30, 30]` at max width 60 produced item indices `[[0,1], [2], [3,4]]` and widths `[60,110,60]`. The 110 px box occupied one line by itself. |
| AC1 | Not run on a candidate | No bundle migration after the gate failed. The app's `npm ls @chenglou/pretext` remains 0.0.4. Only the external spike runner loaded 1.0.0. |
| AC2 | Base replay pass, negative fixture fail as expected, candidate not run | [Snapshot](../../src/lib/layout/parity/snapshot.mjs) replayed all eight included cases (Autumn Leaves, empty, three tie fixtures, and three dense notation variants) at 320, 390, 768, and 1280 px and in three print configurations. It matched 56 line assignments and 12,688 numeric positions with zero measured drift at snapshot precision. With `--perturb`, the same runner added 2 px to the Canvas advance of `Bb7b9#11/Ab` for that browser page. It exited 1 on `dense-chords/320 lines.1.elements.0.beats.0.width`: expected 111.01478, got 111.63275360424034 (Δ 0.61797 px). The perturbation never changed application files. No Pretext candidate exists to replay. |
| AC3 | Not run | The gate stopped work before `measureRich` or its mixed-font Infinity assertion. |
| AC4 | Spike box check pass, acceptance test not run | Step 2b proved boundaries and isolated overflow in the library. The app's section-uniform policy stayed untouched. No candidate section-uniform comparison exists. |
| AC5 | Not run | The gate stopped work before launching `scripts/check-editor-browser.mjs --serve`. No editor load, chord selection, edit, Undo, or PDF download was performed at 390 or 1280 px. No editor end state, PDF page count, or PDF line-break comparison was observed. |
| AC6 | Not run | The gate stopped work before the 64-bar timing comparison and resize cache-hit check. |
| AC7 | Pass for spike notes | The spike called `prepareWithSegments(text, font)` and `measureNaturalWidth(prepared)` from the root export, and `prepareRichInline(boxes)` and `walkRichInlineLineRanges(prepared, maxWidth, onLine)` from `./rich-inline`. Box ranges identify items by `fragments[].itemIndex`. Natural widths matched advance, not the app's extra print ink allowance. No Pretext calls were added to the app. |

After `orch-deslop`, the snapshot and spike share one browser/font setup. A clean reinstall, type check, docs build and links, PWA artifact check, and all 282 Vitest tests passed on `c44f272`. The browser replay passed, the perturbed replay failed on the expected assertion, and the print width gate failed as described. `git diff --stat main...HEAD` and `git diff --check` confirmed the owned scope.

## Reproduce

Use Node 22.23.5 from the repository root. The first snapshot command exits 0. The perturbed snapshot and the spike each exit 1 on the results above.

```sh
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test

runner_dir=$(mktemp -d)
npm install --prefix "$runner_dir" --no-save --package-lock=false playwright@1.64.1 @chenglou/pretext@1.0.0
"$runner_dir/node_modules/.bin/playwright" install chromium

CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" node src/lib/layout/parity/snapshot.mjs
CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" node src/lib/layout/parity/snapshot.mjs --perturb
CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" node src/lib/layout/parity/pretext-spike.mjs
```

## Decision and next step

Stop at the spike gate. The dispatch prohibits a workaround when widths drift past 0.5 px. Before resuming, the lead needs to settle how print will retain its ink-overhang allowance while moving measurement to Pretext. Keep the baseline and rerun the gate under any revised plan.

GBrain page consulted: `projects/chordee`. Its Pretext-driven description does not match the current engine. The lead can record the advance-versus-ink finding when resolving the gate.
