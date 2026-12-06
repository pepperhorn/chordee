# Handoff 0001 — Docs and CI (Codex → lead)

- Return for ledger item `0001`, dated 2026-12-06.
- [Draft PR #1](https://github.com/pepperhorn/chordee/pull/1) · remote branch `codex/astro6-docs` · local branch `orch/0001-docs-and-ci`.
- T3 worktree `/home/shaun/.t3/worktrees/chordee/t3-3c1867d9-80e53c7ef3eb21ca`.
- Original PR head `1ba0a470b09e02fb07eff2e2d0ba15150a807598` and pinned main `0738c9b64d060d2753a5a6b3df4de3bdeef3b3e1`.

## Receiver ack

I’ll preserve the existing Astro docs migration, verify that each source page has a built route and docs-index link, and add one read-only PR check with the Docker install mode. The two remote pins matched, and main merged without conflicts. I’ll push only to the existing draft branch and will not change dependencies or deployment configuration, use application credentials, or touch the lead scaffold. No open questions.

## Scope

The dispatch, spec, and plan remain on the lead’s scaffold commit `03e5a631e847bd9bd2fcfbd42cefc3612ffdd959`. Read them there with `git show <commit>:<path>`.

- `docs/handoffs/2026-12-06-0001-docs-and-ci--lead-to-codex.md`
- `docs/specs/0001-docs-and-ci.md`
- `docs/plans/0001-docs-and-ci.md`

The implementation changed `.github/workflows/ci.yml`, `scripts/check-docs.mjs`, the `check:docs` script in `package.json`, and this handoff. Main merged at `fdf7f6376c0dc82d344ed7455101a41f9836df87`. Compared with pinned main, the PR also includes the existing `check` script, content config, and article render change from `1ba0a47`. The dependency lockfile, Docker and Nginx config, lead scaffold, and ledger are unchanged.

## Proof of done

The implementation commit `734f7b8610d7e208c2077e748741c9f2ffbafe22` was verified in a fresh Git archive using Node `v22.23.5` and npm `10.9.9` after orch-deslop. The only later change is this evidence.

- **AC1, local pass.** `npm run check:docs` built 9 pages and verified the `/docs` index links to all 7 rendered articles, including `/docs/index` from `index.md`. With a disposable copy of the output tree, deleting `/docs/decision-log-template/index.html` or replacing it with non-article HTML exited 1 and named the missing article. Replacing its index anchor’s `href` with `data-href` exited 1 and named the missing link. Removing the docs index exited 1. The intact copy exited 0.
- **AC2, local pass.** `npm ci --legacy-peer-deps` installed the committed lockfile. `npm run check` reported 0 errors, 0 warnings, and 15 hints across 113 files. `npm run test --if-present` exited 0 without running tests because the package has no `test` script. Parsed workflow verification found one `pull_request` job on Node 22 with those commands and `npm run check:docs`. Hosted CI needs a passing result on the pushed head before merge.
- **AC3, local pass.** The workflow has `contents: read`, an ephemeral checkout credential, and no application secrets, deployment steps, or privileged trigger. The local build used no application credentials or live application calls. No deployment was run.
- **Scope and hygiene pass.** `git diff --check` and the pinned-main range check passed. Orch-deslop collapsed source-path normalization into one map and kept the checker independent of Astro’s collection output. The verification-only changes did not alter user journeys.

## Verify with

```bash
npm ci --legacy-peer-deps
npm run check
npm run check:docs
npm run test --if-present
git diff --check
```

For the negative check, make a disposable output root and copy `dist/docs` into it as `docs/`. Remove one article’s `index.html`, then run `node scripts/check-docs.mjs <disposable-output-root>`. The checker must exit 1 and name the route.

## Decisions and follow-ups

- Derive expected slugs from Markdown paths so an empty or incomplete Astro collection cannot quietly shrink the set under test. The current source filenames match the docs route slugs.
- Keep the Docker-compatible peer override and SHA-pin both actions. GBrain’s [Chordee project page](https://github.com/pepperhorn/personal-brain/blob/main/projects/chordee.md) records the baseline peer conflict and missing article routes.
- npm reported 30 audit findings on the unchanged lockfile. Dependency remediation is outside this item.
- Local implementation is complete. Return status is **partial** at commit time because hosted CI is unverified. The lead owns exact-head review and the green CI gate. Keep the PR draft until the lead takes over.
