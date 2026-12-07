# Handoff: 0010 — HTTP-safe chart IDs (lead → Codex)

- **Type:** dispatch · **Date:** 2026-12-07
- **Spec:** [HTTP chart IDs](../specs/0010-http-chart-ids.md) · **Plan:** [Task 0010](../plans/0010-http-chart-ids.md)
- **Application base:** `4a7cbf8b150033b3e83fdec253adeea0841b89e3`
- **Branch:** `orch/0010-http-chart-ids` · **Worktree:** T3
- **Preview port:** 5300
- **Status:** open

Implement the spec in an isolated checkout. Keep the existing chart format
and secure UUID path. The current helper in utils works on Tailscale HTTP,
where `crypto.randomUUID` is absent but `crypto.getRandomValues` is available.
This task is only for the two reported local creation paths. GBrain:
`projects/chordee`.

Run the plan checks before and after orch-deslop. Record both local browser
journeys or any limits in the return handoff. Push only the feature branch and
open a draft against main. No credentials, live services, main push, merge or
release. The lead reviews and owns the ledger.

## Receiver ack

Pending.
