# Handoff: 0017 — Don't repeat the boxed rehearsal mark (lead → Codex)

- **Date:** 2026-12-09 · **Type:** quick · **Ledger:** 0017
- **Branch:** `orch/0017-rehearsal-label` · **Worktree:** T3 · **Port:** 5370
- **Base:** `c89f6d45917a79d08f9431d1dbed08c30a4b3649` · **Status:** closed

## Goal

The operator sees “A” boxed followed by another “A”. The sample chart stores both a section name and a rehearsal mark of A (and B for the second section); `SectionHeader` draws both. Fix presentation across charts, not sample data. GBrain: `projects/chordee` (editor/PDF context).

## Files you own

`src/components/chord-chart/SectionHeader.tsx`, optional adjacent `SectionHeader.test.tsx`, and the two handoffs. Do not edit the shared browser runner/scripts, since 0016 owns them, or stored data, section-level controls, SVG layout calculations, or PDF code. A focused scratch browser check is fine.

## Acceptance and verify

- A boxed A and section name A (ignore surrounding whitespace) render only the box. The mark remains selectable, with section editing and navigation mark unchanged.
- Distinct names such as Verse beside boxed A render normally, and a section name without a mark still appears. No chart data gets removed or rewritten. PDF derives section headers from the chart SVG; verify duplicate absence and distinct preservation in the SVG used for print/PDF, preferably with the existing offline PDF suite or a focused PDF test.
- On local real builds, show the untouched sample produces boxed A plus adjacent A on the base, then one boxed A on the candidate. Verify a distinct name fixture or the existing section edit flow. Run Node 22.23.5 plain `npm ci`, `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, relevant browser checks, orch-deslop and reverify. Push only the feature branch, open and link a draft PR, return head and proof. No merge, watch, or deployment.

## Receiver ack

Ack (Codex, 2026-12-09): I’ll suppress only the adjacent SVG section name when its trimmed value exactly matches the boxed rehearsal mark. The box, section editing, navigation, stored values, and print/PDF path stay intact. I’ll compare local base and candidate builds with a scratch browser check, leave 0016’s shared runner untouched, and open a draft PR from this feature branch only. No open scope questions.
