# Handoff 0005 — Chordee PWA wiring (Codex → lead)

- Date: 2026-12-06
- Type: return
- Branch: `orch/0005-pwa-wiring` in the provided T3 worktree
- Base: `0738c9b64d060d2753a5a6b3df4de3bdeef3b3e1`
- Source brief at local commit `03e5a631e847bd9bd2fcfbd42cefc3612ffdd959`:
  `docs/handoffs/2026-12-06-0005-pwa-wiring--lead-to-codex.md`,
  `docs/specs/0005-pwa-wiring.md`, and `docs/plans/0005-pwa-wiring.md`.

## Receiver ack

I will wire the existing manifest and one worker registration into the editor,
then verify the static output and the existing precached navigation fallback
with Node 22. I will change only the approved wiring paths, add
`scripts/check-pwa.mjs`, and open a draft PR from the pinned application base.
No lead scaffold or ledger, dependency changes, credentials, live testing,
deployment, or browser automation. No open questions.

## Known gotchas

GBrain `[default:projects/chordee]` records the baseline build's unlinked
manifest and registration, and the unrelated Astro docs type error.
