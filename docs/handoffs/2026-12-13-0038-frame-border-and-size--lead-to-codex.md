# Handoff 0038 — [quick] frame tiles without borders + frame size slider (lead → codex)

- **Date:** 2026-12-13 · **Task key:** 0038 · **Branch:** `orch/0038-frame-size` · **Port:** 5580 · **PR:** draft against `main`
- **Background:** 0036 guitar frame strip ([spec](../specs/0036-guitar-frame-strip.md), PR #38). The operator asked for this on 2026-12-13.

## Goal

1. **Remove the border on each frame tile** in `src/components/chord-chart/GuitarFrameStrip.tsx` (`rounded border` plus `borderColor`).
   - This applies to the shape tiles and the "no shape" placeholder, on screen and in the PDF.
   - Keep the tile background only if it still looks right without the border. Otherwise drop it as well, so the frames sit on the page like a songbook, and record which you chose.
   - Keep the keyboard focus ring (`focus-visible` outline).
2. **Frame size slider** in the settings menu, next to the existing Compact size slider (0034, `Toolbar.tsx`; see how `compactSize` is stored in `store.ts`).
   - Label it "Guitar frame size". It's a range from 0.6× to 1.6× in 0.05 steps, defaulting to 1.0×, which is today's size.
   - Save it per device, the same way as the Compact size. It is not chart data.
   - Show it only when guitar frames are on, or show it disabled otherwise. Your choice.
   - It scales the whole tile: the frame, the caption, the n/N label, and the tile's minimum width (now 90px) and height (now 108px).
   - The strip still wraps and never scrolls sideways at any size and width, 320 px included. At 320 px with 1.6×, a frame must still fit within the width.
   - The PDF follows the slider, but the existing rule that the strip takes at most half the first page's music area still wins.

3. **Frame style switch (added 2026-12-13, sent mid-run):** a Standard / Hand-drawn switch in settings, mapped to chordl `GuitarChord` `lineStyle` (`clean` / `handdrawn`). Standard is the default. Save it per device. It applies to the strip and the PDF.

## Scope

- **In:** `GuitarFrameStrip.tsx`, `Toolbar.tsx` (or wherever the settings menu lives), `store.ts` (the device preference), `pdfPages.ts` / `PdfExportDialog.tsx` if needed for the PDF size, `scripts/check-guitar-frames.mjs`, tests, and your own handoff files.
- **Out:** the schema, playback, and layout engine.

## Acceptance criteria

- **AC1:** No border on any frame tile (shape or placeholder) on screen or in the PDF, and the focus ring is still visible with the keyboard. Include screenshots in light and dark.
- **AC2:** The slider sits in settings. At 0.6×, 1.0× and 1.6× the frames resize, and 1.0× looks the same as current main apart from the border. The value survives a reload and isn't written into the chart JSON.
- **AC3:** No sideways scroll on the strip or the page at 320, 390 and 1280 px, at 0.6× and 1.6×.
- **AC4:** A PDF exported at 1.6× uses the larger frames, still within the half-page cap. Attach it.
- **AC5:** With frames off, nothing changes (the 0036 AC1 network check still passes).
- **AC7:** Both styles in light and dark (screenshots), a PDF exported with Hand-drawn, and the choice surviving a reload.
- **AC6:** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` pass.

## Verification

```
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH; npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

## Receiver ack

I’ll remove the frame tile borders, preserve keyboard focus, and add device-local size and style controls to Settings. Size ranges from 0.6× to 1.6× and defaults to 1.0×. Standard defaults to chordl’s `clean` style, and Hand-drawn uses `handdrawn`. Both preferences apply to the strip and PDF within the existing half-page cap and stay outside chart JSON.

For AC7, I’ll record both styles in light and dark, attach a Hand-drawn PDF, and verify that the choice survives reload. I’ll test AC1–AC6 on port 5580, then commit the return handoff and open a draft PR. No open questions.
