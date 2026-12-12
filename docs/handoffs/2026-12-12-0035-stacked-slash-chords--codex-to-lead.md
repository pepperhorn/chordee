# Handoff 0035 — Stacked slash chords (Codex → lead)

- Date 2026-12-12
- Type return · Ledger 0035
- Branch `orch/0035-stacked-slash-chords` · Port 5550
- Base `0e2d1f4` · Implementation `ccd26aea22b60d72019a2403308cece208afa825`
- [Draft PR #37](https://github.com/pepperhorn/chordee/pull/37)
- [Dispatch and receiver acknowledgement](2026-12-12-0035-stacked-slash-chords--lead-to-codex.md)

## Goal and scope

Stack the upper chord, slash and bass in Full, both Compact styles, the optional row and PDF. Share the placement rules with width measurement. The diff covers the owned renderer, format and layout files, the two 0035 handoffs and regression checks. The 0034 slider, store and Compact layout files are outside this work.

## Proof of done

- **Rendering passed.** Chromium 156 at 390 CSS px and DPR 2 verified all five chords in Full, Compact, Stock, the optional row and the PDF preview. Each slash is a separate SVG text glyph between the two baselines. The browser check found no path inside the chord symbols and no overlap between the upper and bass ink boxes. Inspected the rasterized A4 download. Stock spells the altered example `G7b9/B` and Compact spells it `G7(b9)/B`.
- **Petaluma width passed.** Canvas ink at the default 18 px on the 1280 px preview, in CSS px.

  | Chord | Base | Candidate | Saving |
  |---|---:|---:|---:|
  | `C#7/D` | 55.00 | 41.18 | 25.13% |
  | `C6/E` | 44.00 | 29.18 | 33.68% |
  | `Bm7b5/F` | 74.00 | 59.18 | 20.03% |

- **390 px collision check passed on the candidate.** Imported the original April Showers JSON (including A2 `D7 C#7/D D7`), its optional-group version, and Ain’t Misbehavin’ in Full Auto. The minimum primary chord gaps were 6.00, 6.00 and 16.02 px. All chord ink stayed inside the SVG, with zero horizontal overflow. The base also passed the horizontal assertions on all three imports at these settings. The screenshot’s exact horizontal failure remains unverified. On the populated `both` showcase, the same collision check failed on the base with 3.00 px of Nashville overlap and passed on the candidate with 2.76 px of Nashville clearance and 4.96 px of optional-row clearance.
- **Editing passed.** Imported the showcase at 390 px, chose four bars per line, and tapped `C#7/D` in the fitted Full view. The selected slot and input showed that chord. The input was 0.14 px left and 1.01 px above its reference. The selection highlight center was 0.13 px left. Enter moved selection to the next slot.
- **Compatibility passed.** `/Bb`, `D6/9` and `Em7` retained their single Full text runs, font and measured width. Both layout parity comparisons preserved every no-slash case exactly. The standard comparison matched 55 of 69 and the Full/Compact/print comparison matched 72 of 90. The changes were confined to `dense-chords` and `dense-both`, across all seven standard variants and all nine variants in the second comparison. Their slash symbol width changes reposition beats and bars. The `both` systems can also gain Nashville clearance. The checked-in standard snapshot flags the first intentional difference at `dense-chords/320`. Whitespace and Fine Romance pass with zero drift. The fixed-clock Autumn Leaves and meter fixture PDFs are byte-identical to the base.
- **Alternate font measurement passed.** Chromium loaded Bravura and the MakeMusic Finale Maestro Text, Jazz Text and Broadway Text OpenType faces separately. All five shapes were narrower than their flat form, and their upper and bass ink boxes cleared. The 20% target was for Petaluma. The Finale faces were loaded in the measurement fixture. [MakeMusic’s font release](https://makemusic.zendesk.com/hc/en-us/articles/1500013053461-MakeMusic-Fonts-and-Licensing-Information)
- **Repository checks passed.** Node 22.23.5 type check, docs, PWA artifact check, 383 tests, and `git diff --check`. The orch-deslop pass removed the unused glyph edge result and reused the bass token handling. Verification passed again afterward.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5550
```

Run the dispatch base on 5551. With `CHORDEE_BROWSER_MODULES` set to the optional Playwright installation documented in [the browser runner setup](../../scripts/check-editor-browser.md), run the following commands.

```bash
node scripts/check-stacked-slash-chords.mjs
CHORDEE_BROWSER_ORIGIN=http://localhost:5550 CHORDEE_MAIN_ORIGIN=http://localhost:5551 \
  node scripts/check-oversized-auto-bar.mjs --pdf
node scripts/layout-parity/snapshot.mjs --whitespace-only
node scripts/layout-parity/snapshot.mjs --romance
```

For the exact layout comparison, capture `layoutSnapshot.run()` and `optionalParity()` on both revisions using Chromium from `scripts/layout-parity/chromium.mjs`. The local outputs are `/tmp/chordee-0035-proof/browser.log`, `layout-parity.json`, `pdf-parity.log`, `font-metrics.json`, `full-390.png` and `stacked-pdf-page.png` in that proof directory.

## Decisions made

- Used the chord font for all three runs and kept the upper part at its original size. A 0.18 em shift in each direction, a slash at 83% and a bass at 68% kept even the longest target within the width budget. The positioning uses each run’s measured ink.
- Full renders independent text elements in one group so the PDF’s existing text ink scan and the editor’s existing chord selector can both read it.
- Full Auto measures stacked chords using the renderer’s configured ink font. Fixed Full uses its existing chord-row scale. Print uses the configured print font. Optional chords use the existing Compact formatter and ink clearance.

## Return

- Outcome partial for the screenshot’s horizontal before/after proof. Candidate rendering, target width, editing and compatibility verification are complete. The base’s Nashville collision has a passing candidate replay.
- Open question for review is whether the screenshot’s horizontal collision requires a separate repro under S46. S47 remains outside 0035.
- GBrain context [default:projects/chordee] covers the original April Showers and optional-chord workflows. The lead can record the measured width savings and the different base result for the horizontal and Nashville checks.
