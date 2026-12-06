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

## Scope and decisions

- `astro.config.mjs` selects Vite PWA's generated deferred registration.
  Explicit `skipWaiting` and `clientsClaim` preserve the Workbox activation
  defaults that the plugin applies with `injectRegister: 'auto'`.
- `src/layouts/Layout.astro` renders the plugin's manifest and registration
  tags from `virtual:pwa-info`. It adds no second registration path.
  [Vite PWA Astro integration](https://vite-pwa-org.netlify.app/frameworks/astro)
  · [Generated registration](https://vite-pwa-org.netlify.app/guide/register-service-worker#script-registration)
- `scripts/check-pwa.mjs` verifies the built editor and accepts an optional
  output directory for negative fixtures.
- The Workbox fallback, Nginx routing, editor page, dependencies, CI, and
  lead scaffold were left unchanged. No credentials, live testing, deployment,
  or browser automation.

## Verify with

Use Node 22, at least 22.12. Verification used Node 22.23.5 and npm 10.9.9.

```sh
npm ci --legacy-peer-deps
npm run build
node scripts/check-pwa.mjs
git diff --check
git diff --check 0738c9b...HEAD
```

For a negative check, copy `dist`, remove the manifest link or registration
script tag from the copy's `index.html`, and pass the copy's path to
`node scripts/check-pwa.mjs`. Expect exit 1 and a diagnostic naming the
missing link or script. Leave the real build intact.

## Return

- Outcome: done for the requested artifact scope.
- Tested code commit: `b988780fd26f0f18512121bb5987da10a37641b4`.
  The return commit adds only this evidence. Draft PR targets `main`.
- AC1 passed. The built editor links `/manifest.webmanifest` and loads one
  deferred `/registerSW.js`. That script registers the generated `/sw.js`
  at scope `/`, matching the manifest's start URL and scope.
- AC2 passed at artifact level. The checker exited 1 with the expected
  diagnostic for missing and duplicate registration, a missing manifest
  link, and a missing manifest file. The editor page and Nginx config have
  no diff from the pinned base. Online navigation was not replayed in a browser.
- AC3 passed. Workbox's navigation route binds to `/`, which is in its
  precache and resolves to the built editor. Removing `/` from the
  precache or pointing the route elsewhere made the checker fail.
- The orch-deslop pass clarified the activation comment and checker
  diagnostics, tightened the fallback assertion, and repeated verification.
- `astro check` still reports the known `doc.render()` error in
  `src/pages/docs/[slug].astro`, tracked separately in PR #1.
- Browser install, service-worker lifecycle and navigation replay, and
  physical-device behavior were not tested. The shell fallback does not
  establish offline cloud saves, authentication, full fonts, or uncached
  charts.
