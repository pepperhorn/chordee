# Handoff: 0016 — Extended and suspended chord notation (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Ledger:** 0016
- **Docs:** [Spec](../specs/0016-extended-and-suspended-chords.md) · [Plan](../plans/0016-extended-and-suspended-chords.md) · [Dispatch and ack](2026-12-09-0016-extended-and-suspended-chords--lead-to-codex.md)
- **Branch:** `orch/0016-extended-and-suspended-chords` · **Worktree:** T3 · **Port:** 5360 (local proof, stopped)
- **Base:** `44a31c637ef7696355ea267da88c565723e0eef6` (dispatch tree) · **Ack:** `51e684e`
- **PR:** [Draft #19](https://github.com/pepperhorn/chordee/pull/19) · **Tested implementation:** `a72080cc616fcd8a8df01acf43791e2802d16789`. The following commit only records the PR link.
- **Outcome:** done for implementation and local proof. Independent review and hosted verification belong to the lead.

## What changed

The drawer groups 11, ♭11, ♯11 and 13, ♭13, ♯13. Picking an altered upper degree clears its natural base, matching add or opposite alteration in the same store edit. A real 7sus includes the minor seventh, and 9sus also includes the natural ninth. Saved `sus9` retains its prior notes and JSON quality and displays as `sus4add9`. Standard and Nashville text accept both legacy spellings as the old harmony.

Scope stayed with the plan's builder, mobile partials, chord constants and alias table, Nashville formatting, voicing bridge, targeted tests and browser fixtures, and the 0016 handoffs. No changes to schema, store, compact presets, section headers (0017), dependencies or infrastructure. No live account writes, deployment or merge.

## Proof of done

| Criterion | Evidence |
|---|---|
| Pinned baseline | At 320×568 and 390×844 (touch, DPR 2), tapping ♯13 on G13/D and ♭11 on G11/D kept both degree buttons pressed, the natural numbers followed their altered variants, and the sus4 seventh was disabled. The unmodified baseline full browser suite passed. |
| Order, exclusivity, and one Undo | At both sizes each degree and its alterations share a row, ordered 11/♭11/♯11 and 13/♭13/♯13. G13/D → G9♯13/D and G11/D → G9♭11/D remove the matching natural form in the score and field. Switching back removes the alteration. G13♯9♯11add13/D → G7♯9♯11♭13/D keeps the altered ninth, unrelated alteration and D bass. JSON comparisons verify all other slot fields, including the accent, and one Undo restores the prior slot. |
| Conflict and import handling | At both sizes, natural plus altered, add plus altered and dual alterations are rejected without writing or advancing. Selecting away and back leaves an imported conflict unchanged in JSON. |
| Suspended entry and display | Both sizes pass the 7 and 9 toggles, 9sus → 7sus♯9 → 9sus, typed Chords and Nashville entry, and explicit upgrade of imported legacy sus9 with Undo. JSON keeps legacy `sus9`. Markdown and the SVG rasterized into the 390px PDF contain `5sus4add9`, `57sus`, and `59sus`. |
| Exact sampler notes | Both mocked samplers receive C7sus MIDI `[60, 65, 67, 70]` and C9sus `[60, 65, 67, 70, 74]` in root position. Legacy C sus9 stays `[60, 65, 67, 74]`. Tests check the exact repeated inversion cycles on piano and guitar. The same legacy cycles passed against the pinned baseline. |
| Prior behavior | Full local Chromium suite passes the previous mobile journeys, compact presets, read-only and offline checks. Node checks include 187 passing tests, seven docs articles and the PWA artifact check. |

Local artifacts: `/tmp/chordee-0016-final-baseline-proof/mobile-partials-extended.json`, `/tmp/chordee-0016-submit-proof/browser-evidence.json`, `/tmp/chordee-0016-submit-proof/extended-390-suspended.pdf`, `/tmp/chordee-0016-baseline-repeated-notes.log`, `/tmp/chordee-0016-final-node.log`.

### Replay

Use Node 22.23.5 and the optional Playwright 1.64.1 runner in the [browser guide](../../scripts/check-editor-browser.md).

```bash
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_PORT=5360 node scripts/check-editor-browser.mjs
CHORDEE_DIST="<dist built from 44a31c6>" CHORDEE_BROWSER_PORT=5360 \
  node scripts/check-editor-browser.mjs --mobile-partials-extended-baseline
git diff --check
git diff --stat main...HEAD
```

## Decisions made

- Use distinct stored qualities `7sus`, `9sus` and `sus9`, with one display symbol map shared across Chords and Nashville. The existing parser's longest-first match recognizes the new aliases before 7, 9 or sus4.
- When picking an altered 11 or 13, keep the dominant ninth unless a written altered ninth replaces it. When restoring a natural form, carry the unrelated natural upper base as an add if needed. Keep the existing one-add limit.
- Route 7sus through written-tone inversions even without extensions so every played inversion keeps its fourth, fifth and minor seventh. Do not change the legacy interval set or voicing path.

## Follow-ups and limits

- Orch-deslop flattened the builder's target logic and replaced the Undo disabled-state assertion with exported slot equality. Checks passed again. Physical phones, native keyboards, acoustic listening and live services were not tested.
- Existing PDF issue, outside 0016: exporting with a measure selected strips that measure's SVG group. The pinned baseline PDF starts with Bbmaj7 while selected and Cm7 after deselecting. Proof: `/tmp/chordee-0016-baseline-selected-pdf.log`. The notation proof exports from an unselected score.
- GBrain context: `projects/chordee`, especially the 0015 partial rules and the operator's 0016 correction. No GBrain write from the implementer.
