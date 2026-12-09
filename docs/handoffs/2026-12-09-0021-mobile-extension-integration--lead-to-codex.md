# Handoff 0021 — Refresh combined browser coverage (lead → Codex)

- **Date:** 2026-12-09 · **Type:** dispatch · **Status:** closed
- **Ledger:** 0021 · **Branch:** `orch/0021-mobile-extension-spelling` · **PR:** [#22](https://github.com/pepperhorn/chordee/pull/22)
- **Current PR head:** `d37999d706487d99e2ed1474734061b92c02a6b3`
- **Required main base:** `ab39701d12391842d117729980dedc2642645899), which includes navigation `30406df`

## Goal and ownership

Continue the existing worktree and PR. Merge the required main base into your branch. Take ownership of only the mobile partial and slash-bass assertions in the shared browser scripts now that 0019 landed. Apply the updates documented in the [0021 return](https://github.com/pepperhorn/chordee/blob/d37999d706487d99e2ed1474734061b92c02a6b3/docs/handoffs/2026-12-09-0021-mobile-extension-spelling--codex-to-lead.md), preserving pinned historical baseline behavior, all shared coverage and the new navigation assertions. Keep changes scoped to the check scripts plus your 0021 handoffs. Diagnose a real implementation failure if found and report it before expanding scope.

The combined main run found one additional stale selector: `scripts/check-listen-replay.mjs:166` still targets the old **Next** name. Own that one test locator as part of this round. Accept both the old pinned baseline name and **Next beat** with an anchored matcher. Rerun the focused Listen replay on the combined candidate with the same local MIDI fixture; don't change playback or hide other failures.

## Acceptance and verification

The combined branch passes the whole unchanged set of browser journeys with exact **Slash bass / Over**, blocked competing omission/alteration cases, and the canonical 13 spelling. Re-run the 0021 focal test on the combined build, the full Chromium suite (including PDF and offline), and Node 22.23.5 plain install/type/docs/PWA/Vitest. Run orch-deslop then reverify. Report exact final SHA and baseline coverage that still passes or any proof gap. Push only the existing PR branch and link it. No watch, merge, live calls or deploy.

## Receiver ack

Pending.
