# Handoff 0020 — Integrate speaker browser checks (Codex → lead)

- **Date:** 2026-12-10 · **Type:** return · **Ledger:** 0020 · **PR:** [#25](https://github.com/pepperhorn/chordee/pull/25)
- **Branch:** `orch/0020-replay-chord-voicing` · **Spec:** [0020](../specs/0020-replay-chord-voicing.md) · **Plan:** [0020](../plans/0020-replay-chord-voicing.md)
- **Dispatch:** [Integration handoff at `a9701ae`](https://github.com/pepperhorn/chordee/blob/a9701ae/docs/handoffs/2026-12-10-0020-speaker-integration--lead-to-codex.md) · **Previous proof:** [Speaker implementation return](2026-12-09-0020-replay-chord-voicing--codex-to-lead.md)

## Receiver ack

I will merge `335bda504f724d670f8996d6931dd42abb712f55` into the existing PR #25 branch, then update the released browser assertions for the speaker, arrows and Tab order. I will preserve historical modes and test the combined tree without changing app source. The dispatch is one docs commit beyond the pinned merge base, so this return handoff carries the acknowledgement without copying the lead's dispatch or ledger into the PR. No open questions.
