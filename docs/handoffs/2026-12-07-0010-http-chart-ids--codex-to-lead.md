# Handoff: 0010 — HTTP-safe chart IDs (Codex → lead)

- **Date:** 2026-12-07
- **Type:** return
- **Ledger:** 0010 · [Spec](../specs/0010-http-chart-ids.md) · [Plan](../plans/0010-http-chart-ids.md)
- **Dispatch:** [Lead handoff](2026-12-07-0010-http-chart-ids--lead-to-codex.md)
- **Branch:** `orch/0010-http-chart-ids` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-558fe109-62140e2b436afcc3`
- **PR:** [#12 (draft)](https://github.com/pepperhorn/chordee/pull/12) against `main`
- **Application base:** `4a7cbf8b150033b3e83fdec253adeea0841b89e3`
- **Planning base:** `e158cd313962f178415f7f0d6874ed553d88ebc7`
- **Port:** 5300, disposable local static preview
- **Status:** open for review

## Goal and scope

Open editable built-in sample copies and import charts without `meta.id`
on browsers without native UUID support. The existing generator moved
unchanged into `src/lib/chartId.ts`. Only New Chart in `src/lib/utils.ts`,
the lazy default in `src/lib/schema.ts`, and sample copying in
`src/lib/library/factoryLibraryPlugin.ts` call it. The remaining app diff
is focused coverage in `src/lib/schema.test.ts` and
`src/lib/library/libraryPlugins.test.ts`.

No changes to chart format, other factories, cloud sharing, public Community,
auth, dependencies, CI, or deployment. No live account or service was used.
The existing port 5290 dev server and the lead ledger were left alone.

## Return

- **Outcome:** done
- **Commits:** ack `0376d7b`. Verified application and test tree `5cdb1a9c6e6567fc96161b99b6abf90cffe2eb1d`

### Proof of done

| Acceptance | Result |
|---|---|
| Built-in sample opens as an editable copy and reopening allocates a distinct v4 ID | Pass. In the fresh unsigned browser, Library → Sample charts → Autumn Leaves closed Library. Changing Properties → Chart → Title also changed the SVG title. The edited copy exported as `bc48ad0f-1602-4a50-9121-e10d0e49ec4d`. Reopening restored the sample title and exported `8377b79a-4ef2-4adb-ab64-d0798b272764`. The initial seed export held `00000000-0000-4000-8000-000000000001`. Unit coverage independently proves the seed and Library payload IDs stay unchanged and the factory makes no network calls. |
| Missing ID import succeeds and explicit IDs still obey validation | Pass. Removed `meta.id` from the initial 16-bar seed export, gave it a distinct fixture title, and uploaded the file via Import. The editor rendered that title. Export JSON produced v4 ID `2f2cb694-9e8f-4738-9fac-9af1a14e7e04` with the same sections and the original fixture metadata plus the ID. Schema tests preserved a valid explicit UUID, rejected a malformed string, empty string, and null, and asserted no random bytes were requested for those explicit inputs. |
| New Chart retains native fast path and cryptographic fallback | Pass. Compared the moved generator with the base source byte for byte, allowing only the added export. Existing New Chart tests cover native UUID, fallback bytes, v4 shape and distinct IDs. On the same unsigned HTTP build, New chart → Continue without saving opened Untitled and Export JSON produced `Untitled.json`. |
| Actual plain HTTP with no native UUID | Pass. Fresh T3 Incognito Chromium 158 at 1280×800 over a private Tailscale HTTP origin on port 5300. At startup local storage had no keys, `isSecureContext` was false, `typeof crypto.randomUUID` was `"undefined"`, and `getRandomValues` returned 16 bytes. The disposable server's CSP restricted connections to the app origin, so opening Library did not contact live Community. |
| Regression and repo checks | Pass. The new sample and missing-ID tests both failed before the fix with `crypto.randomUUID is not a function`. All 49 tests passed after the fix. Plain `npm ci` worked on Node 22.23.5. The full check chain passed before and after orch-deslop. It reported 0 type errors, 12 hints in unchanged files, 7 rendered docs articles, valid PWA artifacts, and 49 passing tests across 6 files. Deslop found no code cleanup needed. |

Local evidence directory: `/home/shaun/.cache/chordee-0010.A7766R/`.
It contains `browser-proof.json`, four browser JSON exports (seed, two sample
copies, and imported chart), the no-ID input fixture, and `verify.log`.

### Verify with

```bash
node --version  # v22.23.5
npm ci
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Serve the built `dist/` on a non-loopback plain HTTP origin, block external
connections, and use an unsigned profile. Open and edit Autumn Leaves, export
both sample copies, then import a local chart without `meta.id` and export it.

### Decisions and follow-ups

- Passing `createChartId` as the Zod default keeps generation lazy. The leaf
  module imports nothing, so the schema does not depend on editor utilities.
- GBrain `projects/chordee` records the original New Chart fix and the
  Tailscale HTTP behavior. No GBrain write was made by the implementer.
- No pre-merge acceptance gap. Hosted CI and independent review are the lead's
  next gates. Live behavior and deployment were outside this task.
