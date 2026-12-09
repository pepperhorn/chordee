# Handoff 0020 — Integrate speaker browser checks (Codex → lead)

- **Date:** 2026-12-10 · **Type:** return · **Ledger:** 0020 · **PR:** [#25](https://github.com/pepperhorn/chordee/pull/25)
- **Branch:** `orch/0020-replay-chord-voicing` · **Spec:** [0020](../specs/0020-replay-chord-voicing.md) · **Plan:** [0020](../plans/0020-replay-chord-voicing.md)
- **Dispatch:** [Integration handoff at `a9701ae`](https://github.com/pepperhorn/chordee/blob/a9701ae/docs/handoffs/2026-12-10-0020-speaker-integration--lead-to-codex.md) · **Previous proof:** [Speaker implementation return](2026-12-09-0020-replay-chord-voicing--codex-to-lead.md)

## Receiver ack

I will merge `335bda504f724d670f8996d6931dd42abb712f55` into the existing PR #25 branch, then update the released browser assertions for the speaker, arrows and Tab order. I will preserve historical modes and test the combined tree without changing app source. The dispatch is one docs commit beyond the pinned merge base, so this return handoff carries the acknowledgement without copying the lead's dispatch or ledger into the PR. No open questions.

## Return

- **Outcome:** Done locally. Draft #25 needs a fresh review on the integrated head.
- **Pinned main:** `335bda504f724d670f8996d6931dd42abb712f55`, merged as `f9f7de9518a4352ae32b26cb634e898d6309b4f4`.
- **Verified test-bearing head:** `2be49ed8081ea55fb85b117c40c705f4eea246f4`. The next commit adds only this proof. No source changes after the pinned merge.

## Proof of done

- **Shared Chromium:** The tracked suite passed without scratch selector overrides. At 320×568, 375×667 and 390×844 (DPR 2), the 44×44px speaker is hittable in Chord mode and absent in Rhythm and Properties. Previous and Next geometry and mirrored SVGs match pinned main in all nine viewport/mode pairs. Tab follows Previous → Replay chord → Type chord → Next. Edits, controls and navigation passed. Offline retry preserved the edit, and the warm offline A4 PDF matched the online raster using cached assets. The reviewer-reported font timing failure did not recur on either full run. Its assertion was unchanged.
- **Historical browser modes:** All five archived `--mobile-*-baseline` runs reproduced their expected original behavior. The 0021 Listen locator still accepts exactly `Next` or `Next beat`. The speaker baseline at `4f5c722` reproduced the missing button and unwritten F7 playback pitches. Its fifth audition sent bass 41 and guitar `[57,63,67,71,74]`.
- **Speaker and Listen sampler:** All eleven combined F7 Guitar + Bass auditions used F, A, C and E-flat. The combined runner also passed the fitted-duplicate skip, wrap, one-choice fallback, read-only Nashville, unchanged draft/chart/selection/history, delayed-load cancellation and silent blank/N.C./root-only states. The tracked Listen runner passed Clear and N.C. repaints, extension edits, no-ops and stale load/resume cancellation.
- **0021 together with replay:** The focused spelling runner passed on the combined build at 320 and 390 CSS px. A separate sampler probe tapped the real 13 key on `Abm9#11/Eb`, checked `Abm13#11/Eb` and its stored `min13` quality, then replayed it three times on each instrument with Bass on/off. It kept E-flat lowest (39 with Bass, 51 without), the written sharp 11 and thirteenth, and the unapplied `Gm7` draft. Piano played all seven written pitch classes. Guitar's existing five-note fit omitted the upper A-flat root and introduced no unwritten pitches.
- **Local verification:** Node 22.23.5, plain `npm ci`, Astro check, the nine-page build and seven docs links, PWA artifacts, and 250 Vitest tests passed. Orch-deslop checked the scoped diff and prose, kept selectors keyed to accessible names, and left historical, font and offline assertions intact. Verification repeated on the test-bearing commit.

## Review notes and limitations

The [prior review](https://github.com/pepperhorn/chordee/pull/25#pullrequestreview-6268972117) applies only to `b1c23b7`. Its non-blocking notes remain out of scope: same-MIDI slash doubling with Bass on, lower inversion voices beneath the implied root with Bass off, shorter slash-chord cycles and no unit coverage for the request coordinator. No playback, UI, store or schema edits in this round. GBrain context: `[default:projects/chordee]`.

Same-host proof is under `/tmp/chordee-0020-integration.awMY80/`, with the full browser report, five historical runs, sampler logs, spelling evidence and the `check-promoted-minor.mjs` probe. These are local browser and sampler MIDI checks, not physical device, acoustic or live-app proof. No watch, PR merge or deployment.

## Reproduce

With Node 22.23.5 and [the pinned Playwright setup](../../scripts/check-editor-browser.md), run:

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
node scripts/check-editor-browser.mjs
```

For the sampler runs, serve the candidate with `npm run dev -- --host 0.0.0.0 --port 5400`, then run `node scripts/check-speaker-replay.mjs` and `CHORDEE_LISTEN_PORT=5400 node scripts/check-listen-replay.mjs`. For the spelling replay, serve `dist` with `node scripts/check-editor-browser.mjs --serve` and run `node scripts/check-mobile-extension-spelling.mjs candidate` with the matching `CHORDEE_BROWSER_PORT` and `CHORDEE_BUILD_SHA`.

## Closeout

Merged as `a46fda8` after [approval](https://github.com/pepperhorn/chordee/pull/25#pullrequestreview-6269211958) and green CI at `c99cf76`. App and test sources match the reviewed head. Fresh Node 22.23.5 verification passed all 250 tests. No production or acoustic check.
