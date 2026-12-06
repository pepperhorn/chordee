# Handoff 0007 — Astro 7 upgrade (Codex to lead)

- **Date:** 2026-12-06
- **Type:** return
- **Ledger:** 0007 · [Dispatch and receiver ack](2026-12-06-0007-astro-7-upgrade--lead-to-codex.md)
- **Spec and plan:** `docs/specs/0007-astro-7-upgrade.md` and `docs/plans/0007-astro-7-upgrade.md` at local lead commit `c978df86f73f6d1a62594cba3c5d4e2860e09df6`
- **Branch:** `orch/0007-astro-7-upgrade` · **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-c71bd820-49c133627594522e`
- **PR:** Draft against `orch/0005-pwa-wiring` ([#7](https://github.com/pepperhorn/chordee/pull/7)). The draft body links back to this handoff.
- **Outcome:** Partial until the new hosted CI job passes on the reviewed head.

## Goal and scope

Upgrade Chordee to Astro 7 with plain lockfile installs in CI and Docker. Preserve the docs pages and the PWA editor fallback without letting it replace docs on cache misses. Changes are limited to the package manifest and lockfile, CI, Dockerfile, Astro config, the layout's PWA types reference, the artifact check, and these two handoffs. No feature rewrites, deployment, browser automation, or live application calls.

## Acknowledgement and ancestry

Accepted the brief at `7d847cb`. The feature branch starts at PR #7's pinned head `e8297448a15f1385e730575cdc88fc58cdf4f558` and merges PR #1's pinned head `6a1ec5615491fbe2bd6d90d6da7a9597fb4ed0a8` at `cc8dab32b8a23b9d6e6452bd998625e5b687c306`. Both remote refs matched the pins. The scoped implementation is `b3fbc3f0e0d900e0f8874f6734c19ef740cfb749`. The return commit adds only this note. Neither prerequisite branch, main, nor the ledger was changed.

## Proof of done

- **AC1 — Pass.** Manifest, lockfile, and CLI report Astro 7.4.14. The engine floor is 22.23.4. CI and both Docker build stages use 22.23.5. The resolved tree reports Vite 8.4.1.
- **AC2 — Pass.** Plain `npm ci` installed 427 packages with Node 22.23.5 and npm 10.9.9. `npm ls` resolves PWA adapter 2.0.5, React integration 7.1.9, checker 0.9.12, and the PWA types package 0.0.10. No other existing direct dependency resolved to a different version.
- **AC3 — Pass at artifact level.** Astro check reported 0 errors, 0 warnings and 15 hints in unchanged source. The production build emitted all seven articles and the linked docs index. The generated Workbox worker serves the precached editor for `/c/artifact-check`, serves matching precached docs when present, and leaves `/docs?from=artifact-check`, `/docs/`, a trailing-slash article, and a nested docs miss unclaimed. Existing API and asset exclusions still hold. The script also verifies exactly one manifest and one root registration. Six mutated artifacts failed as expected for removed docs denial, removed chart fallback, missing root precache, duplicate manifest, duplicate registration and wrong worker scope.
- **Docker — Pass. The local multi-stage image built with plain npm ci. An isolated Nginx container returned the editor shell for the root and chart link and served the docs index, trailing-slash article, and worker separately.**
- **AC4 — Pending.** Local verification passed. There is no package test script, so `npm run test --if-present` completed without running tests. The Actions run and cross-model review on the exact PR head are lead gates. Browser install, hydration, and offline behavior were not exercised.

## Verify with

Run on Node 22.23.5 with `ASTRO_TELEMETRY_DISABLED=1`.

```sh
npm ci
npm run astro -- --version
npm ls --all astro @astrojs/react @astrojs/check @vite-pwa/astro @unplugin-pwa/core vite
npm run check
npm run check:docs
node scripts/check-pwa.mjs
npm run test --if-present
git diff --check origin/main...HEAD
git archive HEAD | docker build -
```

Local command and fixture logs are under `/tmp/chordee-0007-JubiJP/`.

## Decisions made

- PWA v2 uses the named integration, `generateSW`, and `@unplugin-pwa/core/info`. The existing asset glob covers the listed icons and artwork, so the redundant named asset list was removed after v2 reported duplicate precache entries.
- The artifact check runs the generated worker with a stub cache and no network. It checks which cache key the real Workbox router requests, independent of how emitted aliases are minified.
- Orch-deslop removed a redundant cache-key fallback and split the route cases for scanning. The full clean verification and six negative fixtures were rerun.

## Known gotchas and follow-ups

- GBrain `projects/chordee` documents the old peer-install failure and missing docs and PWA artifacts. Its Astro 6 workaround is historical.
- The large Vite chunk warning remains. The npm audit reports three high advisories already present in the pinned baseline for `@chenglou/pretext`, `nanoid` and `zod`. Unrelated dependency updates were out of scope.
- Merge #1 and #7 first, then restack or retarget this draft to main and recheck the exact head. No compatibility blocker remains in local validation.
