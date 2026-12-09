# Handoff 0022 — PDF page fit (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Ledger:** 0022
- **Spec:** [PDF page fit](../specs/0022-pdf-page-fit.md) · **Plan:** [Implementation](../plans/0022-pdf-page-fit.md)
- **Branch:** `orch/0022-pdf-page-fit` · **Worktree:** created by T3
- **Base commit:** `3cef26cc0a0146d79e0b3980d13fa67d43657e37` · **Port:** 5420
- **Status:** closed · **Implementer:** codex/gpt-6.2-sol (high)

## Goal

Make A4 portrait with a quarter-inch margin and four bars per line work for the Autumn Leaves sample. Provide opt-in scaling for dense lines and keep notation from being clipped or removed in preview and download.

## Scope and files owned

Use the plan's exact ownership. No other task's files, live calls, credentials, merge or deployment. Do not modify the shared browser suite. Do not change chart data or clear the editor selection to export.

## Acceptance criteria and verification

Follow the linked spec and plan. Record why the baseline clips, distinguish layout width from rendered ink and preview zoom from real output scale. Before and after on the same fixture, capture measure counts, paper and margin geometry, preview selection handling and rasterized PDF bounds. Also prove a dense sample that only fits when scaling is allowed, a short final row and a later page. Verify export keeps the QR and offline behavior using existing fixtures, not live auth. Map each criterion to evidence, then run orch-deslop and reverify.

## Known gotchas / prior context

- The screenshot shows A4 portrait, Auto, 0.5″ in the pictured state and a clipped preview. The operator separately tried 0.25″ and fixed four and reports that it did not fit. Recreate these as separate states rather than treating the screenshot as measured 0.25″.
- [Prior PDF evidence](2026-12-09-0017-rehearsal-label--codex-to-lead.md) and GBrain `projects/chordee` document pre-existing selected-header removal from the downloaded PDF. Ledger S23 is included here.
- The export layout uses PDF points and the screenshot's scale value is merely a preview display scale.

## Open questions

None blocking. If an extreme fixture cannot be reasonably rendered, keep the reported cases working and document how the user can resolve the extreme.

## Receiver ack

Acknowledged. I will reproduce the clipped and underfilled A4 output at the pinned dispatch, then use one print layout for preview and download. I will keep native size by default, make shrinking opt-in, and preserve editor selection and all printed notation. I will stay within the plan’s owned files and return local preview and downloaded-PDF evidence plus a draft PR. No blocking questions. GBrain: `default:projects/chordee`.
