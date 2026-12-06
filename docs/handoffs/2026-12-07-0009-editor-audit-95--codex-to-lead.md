# Handoff: 0009 — Editor audit round 2 (Codex → lead)

- **Date:** 2026-12-07
- **Type:** return
- **Base:** `969c3b30e5f1601d90d8701e78571667ae125b2b`
- **Local branch:** `orch/0009-editor-audit-95`
- **Draft PR:** [#11](https://github.com/pepperhorn/chordee/pull/11), remote branch `orch/0009-editor-ui-audit-fixes`
- **Dispatch:** [Round 2](2026-12-07-0009-editor-audit-95--lead-to-codex.md)
- **Scope authority:** Round 2 [spec](../specs/0009-editor-ui-audit-fixes.md) and [plan](../plans/0009-editor-ui-audit-fixes.md) as read with `git show c04be639e30d58f33bfede73633fe0f57025ff63:<path>`. The links in the application branch retain the round 1 text because the lead's updated planning and ledger commits stay local.
- **GBrain:** `projects/chordee` records the pinned 17/20 run and the operator's 19/20 target.

## Goal and scope

Resolve the named accessibility and offline PDF gaps and preserve the previous
viewport replay. Fix the reported New Chart failure on plain HTTP previews.
Keep #11 draft and leave main, the lead's 5290 preview, live accounts, packages,
lockfile, CI and deployments unchanged.

## What changed

- The editor reserves a row after each section for native Add and Remove Bar
  buttons. The buttons are named for the section and measure 44 × 44 CSS px
  independently of score zoom. They do not exist in a PDF or read-only chart.
  The last remaining bar has no Remove action. On mobile, the expanded Tools
  sheet reserves space below the chart instead of covering its hit areas.
- The labeled editor canvas handles Tab and Shift+Tab when a neighboring
  measure exists. At the ends and on controls the browser owns Tab. Property
  controls have associated names. PDF dismiss and completion restore focus to
  a visible desktop Export PDF button or mobile Editor menu trigger.
- The worker caches the PDF chunk and the five notation fonts on demand. The
  toolbar checks the cache entry for its own build before skipping the network
  probe. The exporter stops with a retryable error if a font is missing or is
  not WOFF2, rather than saving an incomplete rendering.
- The separate `b6ff91dba6265c249d8403d2284646cd3a2c1524` commit can be
  cherry-picked on its own. New Chart keeps the native UUID call when present
  and constructs a v4 UUID from Web Crypto bytes on insecure HTTP. No cloud
  UUID path changed.

## Verify with

Use Node 22.23.5 and plain `npm ci`.

```sh
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Follow the [optional runner instructions](../../scripts/check-editor-browser.md)
for Chromium, cold and warm worker requests, PDF downloads, raster comparison,
the editor viewport replay, and both New Chart paths on a real plain HTTP
origin. The evidence folder is `/home/shaun/.cache/chordee-editor-audit-0009`. No live service
was used. Chromium fixture requests for external audio assets were blocked.

## Proof of done

**Outcome:** implementation and local acceptance checks passed. Browser build
source was `e555ddf71ba4f0eb05a94eac524485a51def71d1`. The following return
commit adds this handoff only. The lead owns the independent Impeccable score.

| Criterion | Observed result |
| --- | --- |
| Bar actions and chart keys | Starting from a selected bar, canvas Tab/Shift+Tab advanced and backed up by measure and exited to the page at both ends. Tab and Shift+Tab then moved among the named HTML actions. Enter and Space produced 16 → 17 → 16 for each sample section. Reducing a new four-bar section to one hid Remove and moved focus to Add, with Tools still open at 320 × 568. |
| Touch hit geometry and read-only | At 390 × 844 the last section buttons were 44 × 44, at x=290–334 and 338–382, y=764–808. The last slot hit area ended at y=736. A real touch event added and removed one bar. An intercepted unsigned 16-bar share exposed no section bar actions. The PDF dialog exposed none either. |
| Labels, focus and theme | Native labels and named selectors were found on the Chart, Layout and Tools forms, including mobile selection Lyrics. PDF Escape and completed export restored desktop focus. Mobile Cancel and New Chart Escape restored focus to the collapsed Editor menu. Checked white light PDF dialog, dark PDF and New Chart dialogs (RGB 18,18,18), and white paper in dark mode. Piano and Bass active text measured 4.64:1 in both themes. |
| Earlier viewport journeys | At 1280 × 800, 1366 × 768 and 1440 × 900, toolbar and document widths matched the screen. Sign in and Playback settings were in bounds and the settings panel opened. At 390 × 844 C and maj7 were visible at scrollTop 0, Cm7 became Cmaj7, and Undo restored Cm7. Properties was reachable and Next beat restored the keyboard. At 375 × 667 and 320 × 568, Bars per line and Export PDF received pointer hits over expanded Tools. Bars per line applied, the selected slot remained, and PDF opened. |
| Cold payload | Build emitted 432,658 raw / 144,176 gzip bytes in its two HTML island entry chunks. The four unique cold Astro chunks actually fetched by Chromium totaled 706,202 raw / 226,100 gzip bytes, also the worker install's set. That's 44.9% less gzip than the original 410,584-byte audit baseline and 879 bytes more than round 1. Neither the cold editor nor the initial worker install fetched PDF code. No worker install fetched the notation fonts. The PDF chunk was 461,111 raw / 189,609 gzip bytes on demand. |
| Offline download | With the static server resetting connections, the first attempt gave a reconnect prompt, retained the edited title, and accepted retry in the same page. The warm offline reload downloaded `Autumn Leaves.pdf` (179,562 bytes, A4, two pages). The PDF module and all five fonts returned 200 from the worker. Each font's CacheStorage SHA-256 matched both the built file and the font embedded in the raster source. Online and offline each contained 34 notation glyphs. Removing one cached font caused an alert and no fallback export. Reconnecting allowed a download from the same dialog. |
| Rendered notation | Both PDFs rendered to the same two PNGs at 120 dpi. Page 1 SHA-256 `896509b6edddaaeedf27442a1c5ad87a82caf74333bfd85c92eb25f225633f9f`. Page 2 SHA-256 `6bdd086335937d813f1e7826c4cadd38e51960c303d25b39a7329f2f01f1c3a4`. Visual readback showed the handwritten title and chords, flats, timing, and notation slashes. The comparison used rendered page pixels, independent of PDF metadata. |
| Real HTTP New Chart | On the pinned pre-fix build served independently over Tailscale HTTP, each action raised `crypto.randomUUID is not a function` and left the dialog open. Export still downloaded its backup. On the exact standalone fix and the combined app, the browser reported insecure context, missing `randomUUID`, and functional `getRandomValues`. Both started on the populated sample, closed the dialog, opened a four-bar Untitled, and accepted Cmaj7. Discard downloaded zero files. Export downloaded exactly one JSON with the original title and all 16 bars. The separate browser origin used ports 5295/5293, not the lead's 5290. |
| Verification and scope | Node 22.23.5, seven rendered docs checks, generated worker routing and 43 Vitest tests passed. Astro reported zero errors and zero warnings. Impeccable 4.13.2 source scan returned no flags. Orch-deslop removed duplicate header calculations and untethered labels, then the verify block ran again. The branch diff contains only the owned app/test paths and the two handoffs. |

In the proof folder, `browser-evidence.json` records the browser and cache
readback. `requests.json` contains the server log. `online.pdf`,
`warm-offline.pdf`, the rendered PNGs and `mobile-bar-actions.png` support
visual inspection. `http-base.json` and `http-exact/http-new-chart.json`
record the before/after HTTP check. `new-chart-http.patch` contains only the
standalone UUID fix and utility tests.

## Remaining checks

The exact-head independent score and hosted checks are the lead's next gates.
This is local Chromium and fixture evidence. It does not establish physical
phone or assistive-technology behavior, device latency, signed-in QR sharing,
or live Directus behavior. Nothing was merged, deployed or pushed to main.
