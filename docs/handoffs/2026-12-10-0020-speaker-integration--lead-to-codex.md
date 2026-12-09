# Handoff 0020 — Integrate speaker browser checks (lead → Codex)

- **Date:** 2026-12-10 · **Type:** dispatch · **Status:** closed
- **Ledger:** 0020 · **PR:** [#25](https://github.com/pepperhorn/chordee/pull/25)
- **Reviewed head:** `b1c23b70e87b1067092d76287f88826f80fc6f79`
- **Pinned main:** `335bda504f724d670f8996d6931dd42abb712f55`

## Goal and scope

Resume the existing speaker worktree and PR. Merge pinned main, which includes 0021's mobile chord changes and aligned Listen locator. Keep both edits intact. Own just the speaker/navigation selector and Tab-order changes in the shared mobile browser tests, and the 0020 integration handoff. Do not change audio, chart UI, store or schema in this round. Report a real application failure before expanding scope.

## Acceptance and verification

Use distinct locators for Previous beat, Replay chord and Next beat. Assert the exact arrow geometry remains the same, the third button stays 44px, and the Tab sequence reflects the added control. Keep pinned baseline selectors and assertions intact. Run full Chromium on the combined tree and the focused speaker, Listen sampler and spelling replays. In particular, recheck same-harmony F7, changed minor 13 with a slash bass, unchanged drafts and navigation, and cancel/repaint cases. Preserve offline PDF and other existing coverage. If the smoke run hits the reviewer-reported notation font timing issue, record the failure and retry transparently rather than weakening the check.

Run Node 22.23.5 plain `npm ci` and standard type/docs/PWA/Vitest checks. Run orch-deslop and reverify. Update return proof, push only the existing draft branch, link it, and report exact final head. A fresh independent review is required. No watch, merge, deployment or live calls.

## Receiver ack

Pending.
