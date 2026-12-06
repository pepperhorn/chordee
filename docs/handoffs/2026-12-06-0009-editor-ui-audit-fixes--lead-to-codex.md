# Handoff: 0009 — Editor UI audit fixes (lead → Codex)

- **Date:** 2026-12-06
- **Type:** dispatch
- **Ledger:** 0009 · [Spec](../specs/0009-editor-ui-audit-fixes.md) · [Plan](../plans/0009-editor-ui-audit-fixes.md)
- **Branch:** `orch/0009-editor-ui-audit-fixes` · **Worktree:** created by T3
- **Base commit:** `8407a25262d83cb09306494007cefa2df3ce2740`
- **Preview port:** 5290
- **Status:** closed

## Goal and scope

Address all findings in the spec in a single reviewable PR. The plan is the
file ownership list. No account sign-in, deployment, live writes, dependencies,
or changes outside owned files.

## Acceptance criteria and verification

Follow the exact actions and viewport sizes in the spec and the commands in the
plan. Use the populated built-in sample and a clean browser session. If the
child preview is unavailable, document the gap and leave the final preview
retest to the lead. Do not substitute fixture or source evidence for a click
through. Include the emitted JS size and cold/request-on-open evidence, plus
any unverified criterion, in the return handoff.

## Known gotchas

GBrain project: `projects/chordee`. The Impeccable source scan on main was
clean, so the rendered failures are the relevant comparison. The narrow menu
can unmount the button that opened a dialog. Restore focus to a persistent
control in that case without stealing focus from unrelated interactions.
The PDF download may use only local assets and the unauthenticated options.

## Open questions

None.

## Receiver ack

Accepted. I will fix the six editor audit criteria within the plan’s owned
files, preserve score and document behavior, and verify with Node 22.23.5 and
a local production build on port 5290. The planning commit is
`a2e30fb905ffa297786a6e4aad1162c26358adcc`, descended from the stated application
baseline. I will hand back one draft PR with per-criterion proof or gaps. No
live services, deployment, review, or merge. No open questions.
