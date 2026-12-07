# Handoff — 0011 touch chord root (Codex → lead)

- **Date** 2026-12-07
- **Type** return · **Outcome** closed. PR #14 merged as `63bc77b` after exact-head review and green CI.
- **Spec** [Touch chord root](../specs/0011-touch-chord-root.md) · **Plan** [Task 0011](../plans/0011-touch-chord-root.md) · **Dispatch** [Lead handoff](2026-12-07-0011-touch-chord-root--lead-to-codex.md)
- **Branch** `orch/0011-touch-chord-root` · **PR** [Draft #14](https://github.com/pepperhorn/chordee/pull/14)
- **Worktree** `/home/shaun/.t3/worktrees/chordee/t3-2fc9c03a-7dfe9f041d31126a`
- **Base** `8f1dc5f5db81fec64c53b2b7992aa5365d9d40a7`
- **Tested commit** `c7fd59a26788485386e9ef6d2efbd18f697d4a51` · **Tested tree** `e3b1ad5904e87d8891bc05be73c45583db0a86d7`. The following commit adds only this handoff.

## Goal and scope

Make a touch root or accidental tap edit the selected written chord without a second quality tap. The app diff is limited to `TouchControls.tsx` and the focused browser runner checks. This branch copies only item 0011's spec, plan, and dispatch handoff from the planning commit. The lead ledger, item 0012, playback, schema, dependencies, and deployment are unchanged. The browser runner served a local build on port 5310 without using the operator's dev server or live accounts.

## Proof of done

- **Immediate root edit** — At 390×844 and device scale 2, one G tap changed the score, mobile header, and keypad from Ebmaj7b9 to Gmaj7b9. The active accidental became ♮ and maj7 stayed pressed. Repeating G and ♮ left one Undo step back to Ebmaj7b9.
- **Direct accidentals and no-op repeats** — # and b changed Gmaj7b9 to G#maj7b9 and Gbmaj7b9. ♮ changed Gbmaj7b9 back to Gmaj7b9. In each case, one Undo restored the prior spelling after repeat taps. E and b on the original Ebmaj7b9 added no step ahead of the fixture import.
- **Field preservation** — Exported JSON matched all four fixture slots except the two edited roots. The flagged slot ended at A# and kept maj7, b9, explicit Ab bass, bassOnly, Nashville data, and slash articulation, tie, rest, stem, and direction values. Adjacent slots stayed untouched.
- **Drafts and read-only** — C# on an empty beat and G on an inherited beat showed draft hints with no written chord. Navigation discarded the drafts. N.C. remained on a root tap and changed to Em7 only when m7 was tapped. The local read-only Cm7 share kept its score and header, with all root, accidental, and quality buttons disabled.
- **Quality and browser baseline** — Direct Dbmaj7b9 → Dbm7b9 still preserved extensions and other fields. Repeating m7 added no step and one Undo restored Dbmaj7b9. The complete suite passed at 1280×800, 1366×768, 1440×900, 390×844, 375×667, and 320×568 on Playwright 1.64.1 and Chromium 156.0.8078.4. It matched both rendered online and warm-offline PDF pages. The standalone non-loopback HTTP New Chart replay also passed.

## Verify with

```bash
# Node 22.23.5 and npm 10.9.9
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
# Set CHORDEE_BROWSER_MODULES to the pinned runner's node_modules.
CHORDEE_BROWSER_PORT=5310 node scripts/check-editor-browser.mjs
CHORDEE_BROWSER_PORT=5310 node scripts/check-editor-browser.mjs --http-only
```

`orch-deslop` removed a redundant internal guard and clarified the browser assertions. The full verification block and browser replay passed again. Astro check reported zero errors and warnings, with 12 hints. The docs check verified seven articles, the PWA check passed, and Vitest passed 49 tests in six files.

Local artifacts record the checks and saved chart state. [Verification log](/tmp/chordee-0011.SFpxG3/verify-final.log) · [Browser evidence](/tmp/chordee-0011.SFpxG3/browser-final/browser-evidence.json) · [Root export](/tmp/chordee-0011.SFpxG3/browser-final/mobile-root-flags.json) · [Quality export](/tmp/chordee-0011.SFpxG3/browser-final/mobile-quality-flags.json) · [Plain HTTP replay](/tmp/chordee-0011.SFpxG3/browser-http-final/http-new-chart.json).

## Decisions and follow-ups

The keypad uses the existing slot-chord mutation so a root change writes one history entry. The active letter keeps its accidental when tapped again. A different letter starts natural. Draft state belongs to the selected unwritten slot and is cleared when leaving it.

GBrain `projects/chordee` records the prior mobile quality fix and the six-viewport gate. The lead can promote this outcome after review. No physical phone or playback audition was performed. No open implementation questions.
