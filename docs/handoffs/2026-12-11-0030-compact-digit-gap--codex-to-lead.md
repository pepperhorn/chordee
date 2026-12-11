# Handoff: 0030 — Compact digit gap and Stock sizing (codex → lead)

- Date: 2026-12-11
- Type: return
- Ledger: 0030 (S34)
- Outcome: done
- Branch: `orch/0030-compact-digit-gap` · Worktree: `/home/shaun/.t3/worktrees/chordee/t3-4a14cc0c-2dd3f09abdf31b29`
- Dispatch: [0030](2026-12-11-0030-compact-digit-gap--lead-to-codex.md) · Spec: [0027](../specs/0027-mobile-compact-view.md)
- Dispatch base: `140f3ae674bb7314732fbb41688755a8b5834242`
- Tested code: `3976f3e536377b57fbc8ccd187d1948f6b8eb87d`
- Preview port: 5500

## Goal and scope

Give digit-first Compact suffixes 0.12 em of the suffix size while leaving quality-first suffixes 0.04 em of the root size. The lead added Stock sizing after dispatch. Stock still spells chords exactly as `formatChord` does, with a 60% suffix on the root baseline and full-size root and slash bass. String-only labels stay at root size. Only `src/lib/chordCompact.ts`, its test and the two handoffs changed. Full, print, and the layout and renderer files owned by 0029 are out of scope.

## Proof of done

Unit and parity checks ran on Ubuntu 24.04 (Linux x86_64), Node 22.23.5, and Vitest 4.1.8. Parity and the Compact regression suite used Chromium 156.0.8078.4. Preview checks used T3 Chromium 158 at 360×844 CSS px, DPR 2, on the built editor. Logs, figures and measurements are in `/tmp/chordee-0030-proof.oKJXZo/`.

| Criterion | Result and evidence |
|---|---|
| Compact digit and quality gaps | On the dispatch base plus the new test file, `npm test -- src/lib/chordCompact.test.ts` failed on `C7`, `F6`, `B♭9`, `G13` and `Ab6`. The stub measured 1.20 px instead of 2.16 px at 30/18 px root/suffix sizes. All four quality-first cases passed at 1.20 px. At the tested code SHA all 30 focused tests passed. See `base-final-tests.log` and `verify-after-deslop.log`. |
| Accidental clearance | Unit tests for `B♭6` and `E♭7` passed the 2 px minimum. Both fonts gave 2.25 px of clearance in the rendered SVG. See `browser-evidence.json`. |
| Stock spelling and size | Six new cases failed on the dispatch base because Stock put the entire chord in the root segment. At the tested code SHA, `Bbmaj7`, `Am7b5`, `Fm7`, `Edim7`, `D7/F#` and `F#7b9` preserve `formatChord`, use 30 px only for the root and slash bass, and use 18 px for the suffix at baseline. `N.C.` and `1m7` still use 30 px in both styles. Earlier Stock spelling assertions and the running Compact browser suite passed. See `base-final-tests.log` and `compact-suite/evidence.json`. |
| 360 px digit-gap screenshots | In Full, import each JSON fixture, then enter Compact with Chord symbols set to Compact. `C7 F6 B♭9 Cm7` rendered on one four-bar row in both. SVG ink gaps were 2.088 px before digits and 1.16 px before `m`. The override loaded Georgia from the local Windows font. Chromium rejected BravuraText and used the loaded Bravura fallback. See `compact-default-360.png`, `compact-bravura-georgia-360.png` and `browser-evidence.json`. |
| 360 px Autumn Leaves | Open the default chart, enter Compact, then select Stock. Both styles retained all 16 bars. Compact used 3+3+2 in both sections. Stock used 2+3+2+1 in A (bars 1–2 / 3–5 / 6–7 / 8) and 3+2+3 in B (1–3 / 4–5 / 6–8). Neither style fit four bars on this chart. Stock's `Bbmaj7` and `Ebmaj7` measured 63.75 px each, so their combined ink needs 127.50 px before spacing. Those pairs (A2, A6, B4) exceed even a 116 px three-bar share. `Am7b5` and `D7` need 95.51 px before spacing, more than the 87 px four-bar share before the opening signature takes space. The previous Stock renderer put all text at 29 px and packed A as 1+1+2+1+1+2. See `autumn-leaves-stock-360.png` and `browser-evidence.json`. |
| Full and print | `snapshot.mjs` matched 63 line assignments and 14,039 numeric positions. `snapshot.mjs --romance` matched six and 8,954. Both had 0.00000 px maximum drift. The Compact browser suite also exported byte-identical Full and Compact PDFs, SHA-256 `6142a94fd18780383ed107ddd78972728a8123819540a215413ace6fd3a249dc`. |

## Verification

```sh
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
export CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules
node scripts/layout-parity/snapshot.mjs
node scripts/layout-parity/snapshot.mjs --romance
CHORDEE_BROWSER_PORT=5501 CHORDEE_BROWSER_PROOF=/tmp/chordee-0030-proof.oKJXZo/compact-suite node scripts/check-compact-view.mjs --serve
```

After `orch-deslop`, the install, type check, docs build, PWA check, all 330 tests and both parity runs passed. The cleanup kept the code as written and tightened the handoff and PR wording. The final handoff commit changes documentation only.

## Decisions and follow-ups

- The digit gap uses the suffix size. The smaller quality gap and the stacked accidental's horizontal anchor use the root size, as before.
- Stock takes its text from `formatChord` and splits at digit boundaries to apply the same measured gaps without substituting glyphs. No changes to the equal-share packing rules.
- Native phone and Safari were not retested. No open implementation questions.
- GBrain context: `projects/chordee` identifies the shared SVG layout and separate PDF export. The current spec and the [0027 review](https://github.com/pepperhorn/chordee/pull/29#pullrequestreview-6291262436) define the spacing follow-up. No GBrain write.
