# Handoff 0024 — Offbeat note durations (Codex → lead)

- **Date:** 2026-12-10 · **Type:** return · **Outcome:** done
- **Ledger:** 0024 · [Spec](../specs/0024-eighth-quarter-eighth.md) · [Plan](../plans/0024-eighth-quarter-eighth.md) · [Dispatch and ack](2026-12-10-0024-offbeat-note-durations--lead-to-codex.md)
- **Branch:** `orch/0024-offbeat-note-durations` · **Worktree:** `t3-40b64abc-8ffac10a55760a1b` · **Preview port:** 5440
- **Dispatch:** `a9701aee060942907253bc24da454aee43169b25` · **Tested app commit:** `c272e6834b29ff9af9906d95c25846b6a4d854c2`
- **PR:** [Draft #26](https://github.com/pepperhorn/chordee/pull/26).

## Result and scope

Select any slash in Rhythm. The subdivision grid still chooses the onset. Quarter, Eighth and Sixteenth write an independent duration without moving that onset. Grid clears the written value. The chart and print layout draw only the surviving attacks, with an untied quarter and flagged or beamed short notes as appropriate.

The diff is limited to the Rhythm controls, rhythm span logic, chart store and optional field, shared layout and slash engravers, adjacent tests, the new focused Chromium script, and the 0024 handoffs. No 0020 speaker or playback files, shared browser scripts, navigation, chord partials, PDF compositor, services or migrations changed.

## Proof of done

- **Baseline:** At 390 × 844 the dispatch build selected the second eighth cell in Rhythm, showed two default attacks, and offered no independent duration control.
- **Touch and notation:** Chromium 156.0.8078.4 at 390 × 844 and 320 × 568, DPR 2. Split beats 1–4 into eighths, then selected 1& and 3& and tapped Quarter. The SVG had attacks at 1, 1&, 2& and 3, 3&, 4&, with one stemmed quarter in each figure, no tie or rest under either hold, and no attack on 2 or 4. The same controls made sixteenth–eighth–sixteenth and thirty-second–sixteenth–thirty-second, plus Eighth and Sixteenth independently at an &.
- **History and subsequent edits:** Re-applying Quarter made no extra Undo frame. One Undo restored the covered downbeat and one Redo restored the hold. Grid cleared an authored value and Undo restored it. An accent on 2& registered without disturbing the hold. The lyric, dynamic and harmony survived. The store test also verified that an explicit chord can be written exactly where the span ends.
- **Conflicts and bounds:** The control declined a quarter over an explicit chord or rest, at a covered position, or past a 4/8 measure boundary. Sixteenth remained available when it fit exactly. Store checks also covered Nashville, N.C., articulation, legacy ties, another written attack, an inherited meter override, and grid changes that would move written content.
- **Round-trip and read-only:** Saved local JSON, opened it in a separate browser page, and rechecked the SVG at both sizes. Preserved the edited lengths and all covered slot IDs and default slash data. A routed read-only fixture disabled all four duration buttons and exported identical sections. No live account or sharing endpoint was used.
- **PDF:** Actual one-page download at 390 × 844. The exported SVG matched the score's noteheads, flags, stems, short beams and absence of rests/ties in the figures. Poppler raster sampling found ink at each expected head and white at the two held downbeats.
- **Build and regression:** Node 22.23.5 passed Astro check, docs build and all seven links, PWA artifact check and 260 Vitest tests. After the first green run, orch-deslop removed a non-null assertion and duplicate warning text, tightened comments and prose, and reran Node and focused Chromium verification. The unchanged shared editor Chromium suite passed on the final app build.

Local proof is in `/tmp/chordee-0024-proof.aI6DrX/` on the T3 host, including `evidence.json`, `rhythm-panel-320.png`, `offbeat-390.json`, and `offbeat-390.pdf`. The shared runner recorded `/tmp/chordee-0024-shared.nu1XyY/browser-evidence.json`.

## Reproduce

Use Node 22.23.5 and the optional Playwright setup from [the shared runner guide](../../scripts/check-editor-browser.md). Serve the candidate built with `npm run check:docs` on port 5440 and the exact dispatch build on 5441 with `scripts/check-editor-browser.mjs --serve`. Use local fixtures and block external application requests.

```bash
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES="$runner_dir/node_modules" \
  node scripts/check-offbeat-durations.mjs http://localhost:5441 http://localhost:5440 "$proof_dir"
```

## Decisions and remaining checks

- The chart format adds one optional value, `slots[].slash.duration`, with `quarter`, `eighth` or `sixteenth`. Absence uses the legacy grid. Older builds can ignore the value and must not be expected to re-save it losslessly. There is no version bump, migration, or stored continuation.
- Coverage uses onset offsets and exact ticks under the effective meter. It covers only default slots, never writes rests, and never drops attached content. Edits that would turn an existing duration into an overlap or push it outside the measure are rejected. Grid changes in a bar with a written duration retain exact onsets or are declined.
- GBrain `projects/chordee` records the requested offbeats and the rejection of a preset. No write-back by the implementer.
- Independent review and hosted verify are lead follow-ups. Browser and PDF evidence is local. Physical touch/printing, account save, deployment, and playback behavior were not tested. No merge or deploy performed.

## Review fixes

The old head accepted straight durations inside an eighth-triplet beat, or a hold ending inside one, and rendered the remaining notes without the triplet number. The revision declines those edits. An earlier hold can still cover an entire empty tuplet beat. Ordinary triplet layout and the requested straight-grid figures are unchanged.

The rest, N.C. and triplet shortcuts now show success only after the store commits the edit. The compact chord controls use the same gate. The focused regression reproduced the old enabled eighth duration, and a separate scratch run reproduced the misleading “Rest added” toast. The revised replay keeps the triplet number and the actual warning for all three blocked keyboard actions.

Combined with the merged speaker work at `a46fda8`, Node 22 checks pass with 266 tests. The focused Chromium replay passed at 320px and 390px, including JSON reopen, read-only and downloaded PDF rasters. The full shared Chromium suite also passed on the combined build. No physical device, audio or live checks.

## Closeout

[PR #26](https://github.com/pepperhorn/chordee/pull/26) was [approved](https://github.com/pepperhorn/chordee/pull/26#pullrequestreview-6269582894) and green at `963327c`, then squash-merged as `84b08a1`. The merged application and runners match the Chromium- and PDF-tested head. A clean Node 22.23.5 install on merged main passed type, docs, PWA and all 266 unit tests. Older builds can drop `duration` when re-saving. Deployment and physical-device behavior were not verified.
