# Handoff 0007 — Upgrade Chordee to Astro 7.4.14

- **Type:** dispatch
- **Spec / plan:** [spec](../specs/0007-astro-7-upgrade.md) · [plan](../plans/0007-astro-7-upgrade.md)
- **Branch:** `orch/0007-astro-7-upgrade`
- **Base:** pinned PWA head `e8297448a15f1385e730575cdc88fc58cdf4f558`; integrate docs/CI at `6a1ec5615491fbe2bd6d90d6da7a9597fb4ed0a8`
- **Worktree:** T3 isolated

Implement AC1–AC4. Verify remote pins before beginning and do not rebase or push to either prerequisite branch. Node 22.23.5 is installed locally. Preserve feature behaviors and output. The upgrade may need changes that reflect a documented API or generated artifact difference, but don't relax a guard to make it green. Keep plain lockfile install as the default. Open a draft targeting the PWA branch locally as a stack, and record exact checks and limits. No secrets, deployment, Directus queries, or browser automation. If a true compatibility blocker remains, return results and alternatives rather than silently pinning Astro 6.

GBrain [Chordee](https://github.com/pepperhorn/personal-brain/blob/main/projects/chordee.md) records the old install conflict and intended fixes. The section titled Workflow baseline is historical, not an instruction to keep `--legacy-peer-deps` after this upgrade.

## Receiver ack

Codex accepts the Astro 7.4.14 upgrade and will preserve the generated docs routes, single PWA registration, and editor fallback for chart links. The worker must leave /docs and its descendants to the docs routes on precache misses. Both remote PR heads match the pins. Only this upgrade branch will be pushed, to open a draft against PR #7's branch. No open questions.

The spec and plan links above resolve in the lead checkout at `c978df86f73f6d1a62594cba3c5d4e2860e09df6`. This stack does not include the lead's planning commits.
