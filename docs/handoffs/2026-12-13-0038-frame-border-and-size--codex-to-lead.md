# Handoff 0038 — Guitar frame size and style (Codex → lead)

- **Type** Return · **Ledger** 0038 · **Base** `48b22cee13c116438e08265031d1c3ed3fdf14e8`
- **Branch** `orch/0038-frame-size` · **Port** 5580 · **Worktree** `/home/shaun/.t3/worktrees/chordee/t3-30d6342d-8120d78219070b8c`
- **PR** [#39](https://github.com/pepperhorn/chordee/pull/39), draft against `main`
- **Outcome** Done · **Verified implementation** `d97e333`
- **Context** [Dispatch and acknowledgement](2026-12-13-0038-frame-border-and-size--lead-to-codex.md) · [Guitar frame strip spec](../specs/0036-guitar-frame-strip.md) · GBrain `projects/chordee`

## What changed

Guitar frame tiles and placeholders are borderless and playable tiles keep the keyboard focus outline. Guitar frame size and Frame style appear when frames are enabled. The range is 0.6×–1.6× in 0.05 increments, with defaults of 1.0× and Standard. The screen strip, browser print and PDF use both preferences. The preferences are device-local and have no chart schema, playback or layout-engine changes.

The diff owns `GuitarFrameStrip.tsx`, `Toolbar.tsx`, `PdfExportDialog.tsx`, `pdfPages.ts`, `store.ts`, `scripts/check-guitar-frames.mjs`, and the two 0038 handoffs.

## Proof of done

All browser checks used Chromium 156.0.8078.4. The April Showers fixture included playable chords, slash fallbacks and two missing shapes. The candidate ran on port 5580 and the base comparison used a clean archive of `48b22ce`.

| Criterion | Observed result |
|---|---|
| AC1 | Main reproduced a 1 px border on every tile. Candidate sampled 0 px on playable frames and placeholders. Tab moved focus from G6 to F7 with a solid 2 px focus-visible outline in both themes. The PDF preview had no tile border elements, and the downloaded PDF raster showed both borderless placeholders. [Main and candidate measurements](/tmp/chordee-0038-proof/default-parity.json) · [Light](/tmp/chordee-0038-proof/frames-light-clean.png) · [Dark](/tmp/chordee-0038-proof/frames-dark-clean.png) · [Exported PDF page](/tmp/chordee-0038-proof/april-handdrawn-1.6x-page-1.png) |
| AC2 | In Full View options, the mobile Editor menu and Compact's Guitar frame settings, the controls use the same device preferences. At desktop 0.6×, 1.0× and 1.6×, G6 measured 50.83, 84.58 and 143.98 px wide. Captions measured 7.2, 12 and 19.2 px. At 1.0×, the base and candidate had identical grid tracks, row starts, SVG contents, caption sizes and 108 px tile minimum heights. G6 gained 1.98 px from the removed border. After reload and chart re-import, the slider returned to 1.6×. Both preference changes left the in-memory chart JSON byte-identical, and the exported file contained neither preference. [Browser measurements](/tmp/chordee-0038-proof/browser-evidence.json) · [Exported chart](/tmp/chordee-0038-proof/april-frame-preferences.json) |
| AC3 | At 320, 390 and 1280 px, the viewport, chart container and strip each had equal client and scroll widths at 0.6×, 1.0× and 1.6×. At 320 px and 1.6× the populated strip wrapped to eight rows. Every tile remained inside the strip. [Width checks](/tmp/chordee-0038-proof/browser-evidence.json) |
| AC4 | The 1.6× A4 export rendered G6 at 77.90 pt, up from 64 pt at 1.0×. The cap reduced the requested strip by a factor of 0.761. Its ink occupied 304.14 pt against a 315.45 pt cap. The actual download opened as a two-page A4 PDF and Poppler rasterized page 1. [1.6× PDF](/tmp/chordee-0038-proof/april-handdrawn-1.6x.pdf) |
| AC5 | With frames off in fresh production-build browser contexts, neither initial load nor PDF export requested the frame data, frame UI or svguitar chunks. The score SVG matched after normalizing generated fixture IDs. With the PDF clock fixed, the downloads were byte-identical at 144,232 bytes. All 69 standard, whitespace and romance cases and all 90 optional Full, Compact and print cases matched. [Layout comparison](/tmp/chordee-0038-proof/layout-parity.json) · [Request logs and hashes](/tmp/chordee-0038-proof/frames-off-parity.json) |
| AC6 | The full verification chain passed with 404 tests. The existing browser replay also passed all 12 sampler assertions across frame cycling, playback, a slash shape and keyboard use. [Verification log](/tmp/chordee-0038-proof/verify-final.log) |
| AC7 | Standard produced chordl's straight SVG lines, and Hand-drawn produced curved string paths in every playable frame in light and dark. Hand-drawn was still selected after reload and re-import and appeared in the exported PDF artwork. [Standard light](/tmp/chordee-0038-proof/frames-light-clean.png) · [Standard dark](/tmp/chordee-0038-proof/frames-dark-clean.png) · [Hand-drawn light](/tmp/chordee-0038-proof/frames-light-handdrawn.png) · [Hand-drawn dark](/tmp/chordee-0038-proof/frames-dark-handdrawn.png) · [Hand-drawn PDF](/tmp/chordee-0038-proof/april-handdrawn-1.6x.pdf) |

## Verify with

Use Node 22.23.5. The browser runner uses pinned Playwright 1.64.1 from [browser verification setup](../../scripts/check-editor-browser.md).

```bash
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
npm run dev -- --host 0.0.0.0 --port 5580
```

With the preview running and `CHORDEE_BROWSER_MODULES` set, run:

```bash
node scripts/check-guitar-frames.mjs
node scripts/layout-parity/snapshot.mjs --romance
```

The frames-off comparison also ran against both production builds with service workers blocked to isolate page requests. Workbox precache requests are outside that check. [Comparison script](/tmp/chordee-0038-proof/frames-off.mjs)

Orch-deslop reused the dark-frame check and consolidated PDF caption and height scaling. The full verification chain passed after those edits.

## Decisions made

- Hide both frame controls until the chart has Guitar frames enabled. Full desktop uses View options, Full mobile uses Editor menu, and Compact has a frame settings popover beside its toolbar controls.
- Drop the tile fill on light paper and in print. Keep the dark tile fill because dark mode retains light chart paper and chordl draws dark-mode frames with light strokes.
- Scale the PDF strip's spacing together with the diagrams and captions so the reserved height stays within the first-page cap.

## Follow-ups

Draft review and hosted checks are pending. Browser proof covers Chromium with emulated mobile viewports. Physical-device and physical-print checks were outside this replay.
