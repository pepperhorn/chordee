# Handoff 0002–0004 — Reconcile the document stack

- Date: 2026-12-06
- Type: return
- Dispatch and plan at `1927c393679c2edce8934ef49980798cdce830fc`: `docs/handoffs/2026-12-06-0002-0004-document-stack--lead-to-codex.md` and `docs/plans/0002-0004-document-stack.md`
- Worktree: `/home/shaun/.t3/worktrees/chordee/t3-8963081c-3de4d6d6c2caf0dc`

## Receiver ack

I will merge pinned Astro 7 main into draft #2, then carry #2 into #3 and #3 into #4. I will resolve only the expected lockfile conflict, keep the existing PR bases and verify all three heads on Node 22.23.5. On #4 I will verify or add a local regression using the New Score dialog's trusted store action. I will push only the three existing feature branches, with no browser, live service or deployment work. No open questions.

## Return

**Outcome:** Restacked in the original order. Scope was the lockfile, the New Score regression and this handoff. No production code was authored for the restack.

| Draft PR | Unchanged base branch | Exact base | Updated head |
| --- | --- | --- | --- |
| [#2](https://github.com/pepperhorn/chordee/pull/2) | `main` | `bd7c6bda61db1466d44d1727c86911fcf71b1f14` | `7168f9536fe809dc53d89d99ebad07445dcf5779` |
| [#3](https://github.com/pepperhorn/chordee/pull/3) | `codex/chord-entry-consolidation` | `7168f9536fe809dc53d89d99ebad07445dcf5779` | `0e6bf7ecfca9f1af9f1ab36c1ea6c9cc5be927fa` |
| [#4](https://github.com/pepperhorn/chordee/pull/4) | `codex/read-only-store-enforcement` | `0e6bf7ecfca9f1af9f1ab36c1ea6c9cc5be927fa` | Commit containing this return. Its parent, `1c35e3218ef48160508be1622b03b42521f7d3b5`, contains the regression. |

### Scope audit

- #2: Only `package-lock.json` needed a conflict resolution. The manifest auto-merged, retaining main's scripts and the existing Vitest script and range from #2. `ChordInput.tsx`, `Toolbar.tsx` and `store.ts` auto-merged with main's existing changes. The 13-file diff against main is the chord-entry layer and its dependency: `package.json`, `package-lock.json`, `src/components/chord-chart/{ChordInput,Toolbar}.tsx`, `src/lib/{chordParser,io,nashville,schema,store,utils}.ts` and `src/lib/{nashville,store,utils}.test.ts`.
- #3: Clean merge. The patch ID against the new base is identical to the previous one. Only `src/lib/store.ts` and `src/lib/store.test.ts` differ from #2.
- #4: Clean merge. Before the regression edit, the source patch ID against the new base matched the previous one. The layer retains `src/components/chord-chart/{NewScoreDialog,Toolbar}.tsx`, `src/components/library/Library.tsx`, `src/components/share/ShareResolver.tsx` and `src/lib/store.ts` as already implemented. The only authored source edit is to the existing test in `src/lib/store.test.ts`. This file is the only new handoff or other project doc: no ledger or local lead planning commits entered the stack.

### Proof of done

On Node `v22.23.5` and npm `10.9.9`, plain clean install, type check, docs build, PWA artifact check, full Vitest and diff checks passed on the two lower heads and the #4 regression commit. Vitest passed 8, 11 and 12 tests respectively across three files. Each type check reported zero errors and zero warnings. Each build produced nine pages, with all seven articles linked from the docs index. The PWA checker found one manifest and one root worker registration, with chart navigation fallback and no editor fallback on docs misses. Hosted verify passed on the exact updated heads for [#2](https://github.com/pepperhorn/chordee/actions/runs/47636677527/job/146041368037) and [#3](https://github.com/pepperhorn/chordee/actions/runs/47636804202/job/146041768835). Check #4 after the final push. Independent exact-head reviews are still a separate gate for all three.

The #4 regression opens a `link_view` fixture through `openSharedDocument`, confirms an ordinary title edit leaves both the chart and history unchanged, then calls `openLocalDocument` with `createEmptyChart()`, as New Score does. The fresh chart has one history entry and no share, read-only or fork state. The same edit now succeeds, and undo restores only the blank score. No browser, live auth, service, deployment or device checks were run.

### Verify with

Use the relevant base from the table and run from the branch at its updated head.

```sh
node -v
npm ci
npm ls astro @vite-pwa/astro vitest --depth=0
npm run check
npm run check:docs
node scripts/check-pwa.mjs
npm test
git diff --check "<base SHA>"...HEAD
git diff --check
```

### Decisions and follow-ups

- npm 10's lock-only install against the unseeded Astro lock tried to resolve a newer Vitest and failed in optional peer resolution. Seeded the original Vitest 4.1.8 entries, then ran npm's lock-only regeneration. The final lock preserves every existing main package record, including Astro 7.4.14, `@vite-pwa/astro` 2.0.5 and Vite 8.4.1. It adds 24 records for the existing Vitest dependency. No peer override or install flag is needed for `npm ci`.
- Do not land #3 independently. Its New Score still calls `setChart` and the existing guard test confirms trusted replacement keeps the old read-only flag. After fresh exact-head review and hosted checks, land #4 into #3, then the updated #3 into #2, then #2 into main. The Properties Panel's Nashville label remains deferred.
- No open implementation question. Lead owns review, landing and any GBrain write-back. Prior stack and reviewer context came from [GBrain Chordee](https://github.com/pepperhorn/personal-brain/blob/main/projects/chordee.md) (`default:projects/chordee`).
