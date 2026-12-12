# Handoff 0036 — guitar frame strip (Codex → lead)

- **Date** 2026-12-12
- **Type** Return
- **Ledger** 0036 · **Spec** [guitar frame strip](../specs/0036-guitar-frame-strip.md) · **Plan** [dispatch brief](2026-12-12-0036-guitar-frame-strip--lead-to-codex.md)
- **Branch** `orch/0036-guitar-frame-strip` · **Port** 5560 · **Worktree** `/home/shaun/.t3/worktrees/chordee/t3-0ddc93e3-0610eaba3b884d1e`
- **Dispatch base** `b663a00d3a9b98974dcfe039570df8238941ec5b` · **Main comparison** `79da197` (ledger-only delta)
- **Verified implementation** `059b1b8613c8ad77bf16141fd09af3f53fc142f2`
- **PR** [Draft #38](https://github.com/pepperhorn/chordee/pull/38) against `main`
- **Outcome** Done. Ready for review.

## Goal

Offer an optional row of chordl mini guitar frames above the chart. Frame taps, selected-chord playback and replay share the displayed voicing. The chart keeps each choice and prints the selected frames above the score.

## Scope

- `package.json` and lockfile, guitar frame lookup and schema, chart store, Full and Compact chart toolbar and container, playback, PDF preview and pages, and focused verification scripts.
- The lead approved a narrow `astro.config.mjs` change to exclude unreachable chordl bundles from Workbox precache. The frame renderer and shape data remain precached.
- Layout packing, bar rendering, and the sibling `~/chordl` checkout were outside implementation scope.

## Proof of done

| Criterion | Evidence |
|---|---|
| AC1 | 69 standard, whitespace and romance screen/print snapshots plus 90 optional Full, Compact and print cases matched current main exactly in Chromium 156.0.8078.4. With the PDF timestamp frozen, the baseline and candidate downloads were both 144,232 bytes with SHA-256 `50dbd996c1b8c5d3e54bccda95ceb48686a9a65c1795f006234052e7736037cf`. A fresh production window requested zero frame data, frame UI or svguitar modules with frames off. Workbox fetched those three assets during install and seven frames rendered on the first enable while offline. See [network and PDF parity](/tmp/chordee-0036-proof/network-and-pdf-parity.json) and [layout comparison](/tmp/chordee-0036-proof/candidate-parity.json). |
| AC2 | The stock April Showers fixture displayed `G6, F7, F#dim, Bm7b5/F, Bbmaj7, Bm7, Cmaj7, D7, Em7, Am7` once each in chart order. The strip and containing chart measured equal client and scroll widths of 320, 390 and 992px at the 320, 390 and 1280px viewports. The strip occupied four, three and one row respectively. Both Compact chord styles kept the same sequence. See [browser measurements](/tmp/chordee-0036-proof/browser-evidence.json). |
| AC3 | At 390px, G6 advanced through `2/4`, `3/4`, `4/4`, `1/4`, then back to `2/4`. G6 in bars 1 and 8 both sent `[43,52,59,62]` on guitar plus acoustic bass MIDI 43 for `2/4`. With sample loading held, an F7 tap superseded a G6 tap and only F7 reached the sampler. See [sampler calls](/tmp/chordee-0036-proof/browser-evidence.json). |
| AC4 | The model and sampler unit tests cover ordinary chords, a library slash chord and a slash fallback. Browser calls matched chordl `positionToMidi` for G6, F7, D/F# and Bm7b5/F, with the existing Bass on and off routing. Browser samples were intercepted at `Soundfont.start`. |
| AC5 | With G6 at `2/4` and its second chart occurrence selected, Replay chord advanced to `3/4`. The sampler sent guitar `[50,55,62,64,71]` plus acoustic bass 43. The existing listen and speaker replay scripts also passed. |
| AC6 | Export JSON, reload and re-import restored G6 at `3/4`. Unit round-trips cover absence, present selection, stale identity, Undo, Redo and read-only session overrides. The current main schema accepted the candidate JSON and stripped the new optional field. See [saved fixture](/tmp/chordee-0036-proof/april-frames.json). |
| AC7 | The browser rendered `G7#11/Db` as a non-button tile with “No shape”. `Bm7b5/F` showed the Bm7b5 frame and `/F` marker, while `D/F#` used the library slash shape. |
| AC8 | Browser print displayed the light strip above the chart. The downloaded one-page A4 PDF used the `3/4` G6 fingering. The proof compared the SVG finger coordinates in the PDF preview and the chart before downloading, then rasterized the downloaded page with Poppler. See [PDF](/tmp/chordee-0036-proof/april-guitar-frames.pdf) and [exported page screenshot](/tmp/chordee-0036-proof/april-guitar-frames-page-1.png). |
| AC9 | Tab visited each playable frame in order and skipped the placeholder. Enter and Space advanced F7 and sent the new guitar notes. See light and dark strips at [320 light](/tmp/chordee-0036-proof/april-320-light.png), [320 dark](/tmp/chordee-0036-proof/april-320-dark.png), [390 light](/tmp/chordee-0036-proof/april-390-light.png), [390 dark](/tmp/chordee-0036-proof/april-390-dark.png), [1280 light](/tmp/chordee-0036-proof/april-1280-light.png), and [1280 dark](/tmp/chordee-0036-proof/april-1280-dark.png). |
| AC10 | Full verification passed after orch-deslop, with 404 tests and all seven rendered docs articles. A clean plain `npm ci` also passed, matching CI. See [verification log](/tmp/chordee-0036-proof/verify-final.log). |

### Disabled layout reference

The unmodified `snapshot.mjs` default assertion against the older checked-in canvas baseline reports the same `dense-chords/320` delta of 1.01547px on main and candidate. Capturing the suite's output on current main and the candidate produced byte-identical JSON. The unmodified romance comparison passed with zero drift across 8,924 positions. The unmodified optional comparison passed all 90 cases against a fresh main capture.

### Bundle and precache

| Measurement | Main | Candidate |
|---|---:|---:|
| Initial `ChordChartEditor` module | 281,165 B | 244,996 B |
| Initial module gzip | 97,793 B | 85,308 B |
| All initial window JS modules | 892,216 B | 896,636 B |
| All initial window JS modules gzip | 299,525 B | 301,165 B |
| Workbox precache | 29 entries, 1,330.11 KiB | 38 entries, 1,977.19 KiB |

## Verify with

```bash
export PATH="$HOME/.nvm/versions/node/v22.23.5/bin:$PATH"
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5560
```

Run the browser checks in a second terminal with the pinned Playwright runner. [Browser verification setup](../../scripts/check-editor-browser.md)

```bash
node scripts/check-guitar-frames.mjs
CHORDEE_LISTEN_PORT=5560 node scripts/check-listen-replay.mjs
CHORDEE_SPEAKER_PORT=5560 node scripts/check-speaker-replay.mjs
node scripts/layout-parity/snapshot.mjs --romance
```

The orch-deslop pass removed a redundant async wrapper and reused the frame-enabled flags in the chart subscription. The verification chain and focused browser test then passed.

## Decisions made

- Optional metadata stores `{ enabled, selections }`, with six relative frets and `baseFret` as the shape identity. Read-only charts keep overrides for the open document. Editable charts keep choices and the toggle in undo history, including choices made in Compact.
- Standard listen-mode selection plays the displayed frame. Replay following a successful same-harmony frame audition cycles it. Direct frame taps always audition on guitar with the same bass and cancellation logic.
- Use the exact chordl library shape where available. Unsupported qualities include add2, 9sus, sus9, 11sus, 13sus and m13. Some written extension combinations are also absent. Slash misses can use their bass-less shape with a separate marker. The optional reverse-cycle gesture was omitted.
- The PDF uses the same mini renderer in the light theme and reserves first-page space for its SVGs. A large strip scales to fit within half the available first-page music area.
- Per the lead's AC1 clarification, page-originated module requests are the disabled feature gate. Workbox keeps the mini renderer and shape data offline, while skipping the unused chordl panel, strip, zip and soundfont bundles. Verovio emitted no assets into `dist`.

## Open questions and follow-ups

No open scope questions. Review is pending. GBrain project context came from `projects/chordee`.
