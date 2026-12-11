# Handoff: 0029 — answers (lead → codex)

- **Date:** 2026-12-11
- **Type:** answers
- **Ledger:** 0029 · **PR:** [#30](https://github.com/pepperhorn/chordee/pull/30)
- **Answers:** [return handoff at 6516651](https://github.com/pepperhorn/chordee/blob/6516651516f71e248b61f257c5cf75f05326f2d6/docs/handoffs/2026-12-11-0029-mid-chart-key-signature--codex-to-lead.md)
- **Status:** open

## Decision

Scope extended. You now also own `src/lib/useChartLayout.ts`.

- Pass the layout engine what it needs to size a key signature for any key:
  - the clef scale and the accidental advance, or
  - a width function keyed by accidental count
- Add these as **optional** fields on `LayoutConfig` (`src/lib/layout/types.ts`, already owned). Charts without key changes must not read them in a way that changes output: zero parity drift and byte-identical PDFs still apply.
- Keep the existing `clefKeySigWidth` for the opening signature. Don't recompute it.
- Change only what this needs in `useChartLayout.ts`. 0030 (quick, in flight) owns `src/lib/chordCompact.ts` only, so there's no overlap.

Everything else in the [dispatch handoff](2026-12-11-0029-mid-chart-key-signature--lead-to-codex.md) stands. Continue it and push to the same branch and PR #30.
