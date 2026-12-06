# Handoff: 0009 — Editor UI audit fixes (Codex → lead)

- **Date:** 2026-12-06
- **Type:** return
- **Ledger:** 0009 · [Spec](../specs/0009-editor-ui-audit-fixes.md) · [Plan](../plans/0009-editor-ui-audit-fixes.md) · [Dispatch and ack](2026-12-06-0009-editor-ui-audit-fixes--lead-to-codex.md)
- **Branch:** `orch/0009-editor-ui-audit-fixes` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-4a677405-735761e0beae6184`
- **PR:** [#11 (draft)](https://github.com/pepperhorn/chordee/pull/11)
- **Base:** `8407a25262d83cb09306494007cefa2df3ce2740` application · `a2e30fb905ffa297786a6e4aad1162c26358adcc` planning ancestor
- **Preview port:** 5290 · **Status:** open for lead replay and review

## Goal and scope

Fix the six editor audit criteria on the built-in Autumn Leaves sample without altering the score design, account or Library behavior, or document contracts. Owned files are those in the plan plus the lead's scoped additions at `8419257f4b9b4b75fb16c446671ee8fd5743c20e` and `43e78685a6741e8c7103fdb61055ebca9d01cf63`. Only the item’s code and handoffs changed after the planning ancestor. No dependency, manifest, or existing route changes. No sign-in, live APIs, deployment, or physical device/audio testing.

## Verify with

Use Node 22.23.5 and plain npm. Serve the `dist/` output on port 5290 with `--host 0.0.0.0` for the lead replay. Start with fresh browser storage and wait for worker install before checking the cold requests.

```sh
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

## Return

- **Outcome:** done locally. The lead's independent replay and cross-model review remain.
- **Commits:** acknowledgement `35b816d`; production tree verified at `624f5efc395c703e8f792ff54ee15486b4e8d9af`. Any later commits on the branch are this handoff only.
- **Proof of done:** built output, fresh unsigned T3 Chromium session, DPR 2. The local static server logged first-party requests, disabled browser HTTP caching, and blocked external scripts and API connections with CSP.

| Criterion | Observed result |
| --- | --- |
| 1. Desktop toolbar | With a beat selected at 1280×800, 1366×768, and 1440×900, document and toolbar scroll widths were exactly 1280, 1366, and 1440 CSS px. Toolbar height was 44px at all three widths. Sign in right edges were 1268, 1354, and 1428px, and Playback settings right edges were 1165.5, 1251.5, and 1325.5px. Playback settings opened Chord Playback. View options exposed zoom, four visibility toggles, texture, and color. Clicks at 1280 toggled all four options, set zoom to 110% and back to 100%, and selected Subtle, which showed the paper overlay. The labeled color input updated the paper to RGB(235,228,207) when exercised through the browser's input events. The native color chooser was not automated. |
| 2. Mobile entry | At 390×844, clicked the first beat. With Tools at scrollTop 0, C and maj7 were fully visible at y=651–695 and y=781–825. C → maj7 changed Cm7 to Cmaj7 without scrolling. Undo restored Cm7. Properties opened on the same beat and showed Division and Dynamics. Next beat closed Properties and reset the Tools scroll position to 0. |
| 3. Menu, labels and focus | Editor menu measured 44×44px, with expanded false → true on open. New chart → Escape focused the visible Editor menu with expanded false. New chart → Continue without saving opened Untitled. Key, Tempo, Title and Composer each had a bound label. Clicking Composer focused its field. Desktop beat selection and reselection focused inline chord entry. Typing Cmaj7 and pressing Enter advanced selection, and one toolbar Undo restored Cm7. With a beat selected, zoom reflow kept focus on Zoom In inside View options. Escape returned focus to View options. |
| 4. Contrast and theme | Active Piano and Bass computed to RGB(255,255,255) on RGB(230,26,26), 4.64:1 in light and dark. Both New Chart and PDF portals used RGB(255,255,255) in light and RGB(18,18,18) in dark. The editor chart paper stayed white, as did PDF preview paper, which kept dark ink. |
| 5. Last-bar controls | At 390px the Add and Remove targets in both sections spanned x=367–385. Scrolled to the final section and clicked Add and Remove. The sample count went 16 → 17 → 16. |
| 6. PDF on demand | Cold window script requests and first worker install contained no PDF chunk. Restored network after the cold offline attempt and clicked Export PDF again without refreshing. Two preview pages rendered within the mobile width (x=16–374). Unsigned Download PDF produced a valid 179,349-byte PDF 1.7 of the untouched sample. The edited sample also downloaded, at 173,044 bytes. The request log shows local PDF JS and font fetches, with neither account nor share calls. |

### Initial JavaScript

| Asset or total | Minified bytes | Gzip body bytes |
| --- | ---: | ---: |
| `ChordChartEditor.DJhGClzg.js` | 249,430 | 86,812 |
| `client.rVPfPBdi.js` | 179,941 | 56,342 |
| `react-dom.Bi_DVfA0.js` | 11,541 | 4,119 |
| `select.Cgo8hovP.js` | 262,813 | 77,948 |
| Cold window `/_astro` total | 703,725 | 225,221 |
| Cold window total including `registerSW.js` | 703,849 | 225,340 |
| Baseline `/_astro` total at `8407a25`, same gzip settings | 1,160,986 | 410,584 |
| `PdfExportDialog.D9l8q_8U.js`, first open only | 461,121 | 189,562 |

Browser Resource Timing measured 226,840 transferred bytes including response overhead for the cold window JS. The worker separately requested its own `sw.js` and Workbox script, then cached the editor, renderer, shared chunks and registration script. The first PDF open logged a same-origin HEAD and one PDF chunk GET. Workbox stored that chunk in `chordee-pdf`. The server log is the encoded-byte source for the worker-routed PDF request. Local evidence is under `/tmp/chordee-0009-proof.XeYgGU/` in `replay.json`, `exact-head-requests.tsv`, `final-verify.log` and `Autumn-Leaves.pdf`.

### Offline and verification

- With the local server dropping connections, the installed worker reopened the sample, which remained editable. First-ever PDF export showed the reconnect message, fetched no PDF code, and preserved the Cmaj7 edit. Reconnecting and clicking again succeeded on the same document. A later offline reload reopened PDF preview from the runtime cache without a PDF network request.
- PDF runtime caching keeps up to two hashed chunks. First use for an uncached build needs connectivity. The existing on-demand music fonts are still excluded from precaching. Offline export typography after a fresh reload was not certified. A missing module after a deployment race can still require a reload, with a JSON backup message to protect edits.
- Plain install passed. Repeated the full verify command after orch-deslop. Astro reported zero errors and warnings, seven docs articles passed, PWA routing checks passed, and all 41 tests passed. A copied build with a PDF URL injected into the precache failed the new guard.

## Decisions made

Grouped low-frequency view settings under one named desktop popover. Mobile selection details are a disclosure next to beat navigation. The inline chord input separates position from selection focus so reflow cannot close the popover or steal focus. The document root carries the editor theme for portals, while printed pages use light paper tokens. A narrow chart gutter leaves room for the last-bar controls without moving the score heading. The immutable PDF chunk stays outside install and uses a bounded on-demand cache.

## Known gotchas and follow-ups

GBrain context: `projects/chordee`. Replay the draft's exact head on the populated sample using the spec sizes and check the cold window and worker separately. The source audit is at `/tmp/chordee-impeccable.woS8e8/audit/chordee-ui-audit.md`. No new GBrain writes from the implementation branch. No open product questions.
