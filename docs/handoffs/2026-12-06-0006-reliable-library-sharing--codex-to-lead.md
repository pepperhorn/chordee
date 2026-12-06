# Handoff 0006 — Reliable Library sharing and forks (Codex → lead)

- **Type:** return
- **Ledger:** 0006
- **Branch:** `orch/0006-reliable-library-sharing`
- **Base:** `f7298f4acff07fbd587276f8db28d9ace9d8f7dc`

## Receiver ack

I’ll keep owned sharing and revocation truthful, fork only the selected Community chart, and remove account email from the catalogue request and display. I’ll use synthetic fixtures and preserve the trusted document-open transitions and existing backend policy. The dispatch sits on lead-local commit `9af786a2cc57adfad7ff756b4553b16736c8f8fb`, outside the pinned branch, so this return handoff carries the ack. No open questions at intake.

## Goal and scope

Return AC1–AC5 for the approved Library and sharing fixes. Read `docs/specs/0006-reliable-library-sharing.md`, `docs/plans/0006-reliable-library-sharing.md`, and `docs/handoffs/2026-12-06-0006-reliable-library-sharing--lead-to-codex.md` at lead-local commit `9af786a2cc57adfad7ff756b4553b16736c8f8fb`. This branch does not carry that commit or other lead-local planning, ledger, or config.

- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-376c18d2-712a50e608afd116`
- **Changed files:** `src/lib/cloudShare.ts`, `src/lib/cloudShare.test.ts`, `src/lib/library/{librarySchema,publicLibraryPlugin,userLibraryPlugin,libraryPlugins.test}.ts`, `src/components/library/Library.tsx`, `src/components/share/ShareDialog.tsx`, and this handoff.
- **Unchanged:** PDF caller, app auth and policy, backend schema, share resolver, chart store and other plugins. No deploy, merge, or push to main.
- **GBrain context:** [projects/chordee](https://github.com/pepperhorn/personal-brain/blob/main/projects/chordee.md), for the initial sharing, stale-source fork, and author-label findings.

## Verify with

Use Node `22.23.5` and npm `10.9.9` in the worktree.

```bash
npm ci
npm run check
npm run check:docs
node scripts/check-pwa.mjs
npm test
git diff --check f7298f4acff07fbd587276f8db28d9ace9d8f7dc...HEAD
git diff --name-status f7298f4acff07fbd587276f8db28d9ace9d8f7dc...HEAD
```

## Return

- **Outcome:** done for the fixture-only brief. Draft PR head is the review candidate.
- **AC1:** The owned-link helper rejects missing or mismatched owned saves, denied or unconfirmed visibility PATCHes, and failed shortcode lookups, updates, or creates. Fixtures assert no shortcode fetch or write after visibility failure and no create after failed lookup. Successful new and reused links keep `/c/<code>`. Share sets its link only after the helper resolves. PDF awaits the same helper before setting the QR URL, rendering the PDF, or downloading it. Its existing catch surfaces a rejection without a caller change. The helper is tested directly. Dialog rendering and download behavior were inspected in code, not exercised in a browser.
- **AC2:** Make private shows on owned, non-private cards. It looks up the save with the current owner's app identity, PATCHes that row, and requires the same row ID and requested visibility in the response. Library reloads both Your Library and Browse on success without closing or opening a document. Fixtures cover the refreshed private card, no success toast for unconfirmed revocation, unchanged editor chart and history, and a non-owner resolve returning no document and issuing no view bump.
- **AC3:** The Community plugin checks both the selected save row and the validated payload identity. Missing, denied, offline, malformed, and mismatched sources issue no POST and preserve the editor. A rejected POST also preserves it. The successful fixture holds the POST open to prove no editor transition before success, then records one trusted open of the new private copy. Ordinary Community, owned, and sample opens still use `openLocalDocument`.
- **AC4:** Catalogue fixtures assert that only name fields are requested from the author relation. A supplied synthetic email is ignored, and absent names show “Community member.” Successful empty results and failed fetches reach separate Library render branches.
- **AC5:** All network fixtures stub fetch with no live fallback. Node 22.23.5 plain install, type check, nine-page build, seven docs links, PWA artifact check, and all 41 Vitest tests (29 new) passed. Orch-deslop removed the best-effort share path and stale editor-store fork, tightened the test types and action wiring, and repeated verification.

### Decisions and limits

- Share creation remains multiple requests. A shortcode failure after confirmed visibility reports that partial outcome. It does not invent a rollback or hand out a link.
- A successful visibility PATCH without matching row and visibility is unconfirmed. The client does not retry a write or treat its filters as backend authorization.
- No browser or live application requests, credentials, permission or policy changes, or deployment. Live app-user grants and Directus response shapes remain unverified. Independent exact-head review and hosted CI are lead gates. No open implementation questions.
