# 0010 — Share the chart UUID generator

Spec: [HTTP chart IDs](../specs/0010-http-chart-ids.md).

## Task 0010

- **Depends on:** merged #11 on main `4a7cbf8`.
- **Owns:** a small dependency-free chart ID module, `src/lib/utils.ts`,
  `src/lib/utils.test.ts`, `src/lib/schema.ts`, `src/lib/library/factoryLibraryPlugin.ts`,
  and focused schema or Library tests. Owns the acknowledgment and return handoff.
- **Approach:** move the existing generator unchanged into the leaf module.
  Use it in New Chart, the schema's missing-ID default, and built-in sample
  copy creation. Preserve lazy defaults and avoid dependency cycles.
- **Acceptance:** all criteria in the spec. Keep `src/lib/cloudShare.ts` and
  other factories out of scope.
- **Verify:** Node 22.23.5, plain `npm ci`, `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`.
  On a clean local built preview, open Library → Sample charts → Autumn Leaves
  and confirm the copy is editable and carries a unique v4 ID. Import a local
  chart JSON fixture with its metadata ID removed, then export it to verify the
  generated ID. Use test data only, no sign-in, live APIs or saved user charts.
