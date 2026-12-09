# Handoff 0021 — Refresh combined browser coverage (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return
- **Ledger:** 0021 · **Branch:** `orch/0021-mobile-extension-spelling` · **PR:** [#22](https://github.com/pepperhorn/chordee/pull/22)
- **Dispatch:** [amended integration handoff at 42aa19e](https://github.com/pepperhorn/chordee/blob/42aa19ef504b0dff97fbefdd1b7315e36e88b39a/docs/handoffs/2026-12-09-0021-mobile-extension-integration--lead-to-codex.md)
- **Previous proof:** [0021 implementation return](2026-12-09-0021-mobile-extension-spelling--codex-to-lead.md)

## Receiver ack

I will merge the pinned `ab39701` into the existing PR branch and update only the shared mobile partial and slash-bass assertions. I will preserve the historical modes, PDF and offline coverage, and 0019 navigation assertions. The dispatch is one commit past the pinned base, so this return document carries the acknowledgement without copying the lead's dispatch or ledger into the PR. I also own the released Listen replay locator from the amended dispatch. No blocking questions.

## Return

- **Outcome:** Done locally. The draft remains open for exact-head review and hosted checks.
- **Pinned main:** `ab39701d12391842d117729980dedc2642645899`, merged cleanly as `f494dcc`. No lockfile or manifest changed.
- **Test-bearing head:** `7f34635898e2676c75f6177d534e9fc23687e0d8`. The next commit adds only this evidence. The exact PR head is recorded by `git rev-parse HEAD` in `/tmp/chordee-0021-integrated/final/head.txt` and in the focused replay JSON.
- **Round scope:** Only four browser scripts and this 0021 handoff differ from the pinned merge commit. No production, playback, navigation, layout or PDF source changes in this round.

## Proof of done

- **Repository:** Node 22.23.5, plain `npm ci`, Astro (0 errors, 0 warnings, 10 hints), docs (7 articles), PWA artifact check, and 245 tests across 10 files passed.
- **Full Chromium:** Passed at 320, 375 and 390 CSS px on the phone journeys, plus desktop, read-only, compact, plain HTTP and the unchanged navigation assertions. Cold offline retry preserved the edit. Warm offline A4 PDF matched the online page raster and used cached assets. The shared chord replay tests the exact **Slash bass / Over** label, disabling competing omissions, disabling `no5` under ♭5 and ♯5, and blocking redundant `add13` on `F13add2/A`. It still exercises add replacement using `add4` and checks exported JSON and Undo.
- **0021 focused replay:** Passed on the combined build at 320×568 and 390×844, DPR 2. It still checks `Abm13#11/Eb`, natural-11 preservation, both fifth keys, legacy `Daug` without data mutation, omission history, draft, typed, Nashville, read-only and C/E Undo. The typing path uses the merged **Next beat** name.
- **Listen:** The existing Astro dev replay passed on the combined candidate and pinned baseline `9c7878fb100decec199c21092588ea0d342aed91`. The anchored matcher accepts only **Next** or **Next beat**. The candidate tested exact instrument/MIDI requests at the mocked sampler for ordinary, Nashville, dual, repaint, pending-load and pending-resume cases. The invalid-entry alert still produces no MIDI.
- **Historical modes:** All five `--mobile-*-baseline` modes reproduced the intended old outcomes on their documented separate builds from [the browser guide](../../scripts/check-editor-browser.md). The focused 0021 baseline also passed on `28482f930a1e68dbad7d6bc877cfd1651abce1b2`. The historical paths retain the old label.
- **Neighbor checks:** The unchanged standalone PDF replay passed the A4 and Letter density, long-title, zoom and selection fixtures. The unchanged beam replay passed on the combined editor and downloaded PDF against `30406df7416fde44284a1adf51bfdbd3aa682199`, the pre-beam main commit with the same PDF layout. Comparing with the original pre-PDF beam baseline `137c34e` still reproduced each side's stem and raster behavior, but its cross-build coordinate equality failed because the intervening PDF fit changed the print widths. The layout-matched baseline passed that equality unchanged.

Same-host evidence root is `/tmp/chordee-0021-integrated/`. See `final/` for exact-head repository, Chromium and Listen proof. The root also contains the historical, beam and standalone PDF runs. These are local browser, fixture and MIDI-observation checks. No physical device, physical audio, live app, deployment, or merge verification.

## Reproduce

Use the documented optional Playwright 1.64.1 install and Poppler. On Node 22.23.5, run:

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES=/path/to/runner/node_modules node scripts/check-editor-browser.mjs
```

For the focused replay, serve the candidate build with the shared runner's `--serve`, then run [the 0021 script](../../scripts/check-mobile-extension-spelling.mjs) in candidate mode with that port and `CHORDEE_BUILD_SHA`. For Listen, run `npm run dev -- --host 0.0.0.0 --port 5443` and then `CHORDEE_LISTEN_PORT=5443 node scripts/check-listen-replay.mjs` with the same Playwright install.

Orch-deslop kept the slash-bass locator keyed by its exact label, including when the drawer is closed, and left the shared navigation and export checks intact. The final verification repeats the requested checks before push. GBrain project context is `[default:projects/chordee]`. No implementer write-back.

## Closeout

Merged as `335bda5` after [approval](https://github.com/pepperhorn/chordee/pull/22#pullrequestreview-6258385513) and green CI at `3991d12`. Source and scripts on main match the reviewed head. A clean Node 22.23.5 verify passed with 245 tests. This releases the shared browser scripts for the speaker integration and the Rhythm controls for offbeat duration editing.
