# Handoff: 0027 — Mobile compact view (codex → lead)

- **Date:** 2026-12-11
- **Type:** return
- **Ledger:** 0027 · [Spec](../specs/0027-mobile-compact-view.md) · [Plan, T1](../plans/0027-mobile-compact-view.md) · [Dispatch](2026-12-11-0027-mobile-compact-view--lead-to-codex.md)
- **Branch:** `orch/0027-mobile-compact-view`
- **Worktree:** `/home/shaun/.t3/worktrees/chordee/t3-defd619b-b79283f481bb51ec`
- **Base:** `91d6e508e402ff7d2fe2019d2b73336f96bc9272`
- **Status:** blocked

## Goal

Add an opt-in, read-only Compact view and keep Full, print and PDF unchanged. This handback contains the scope blocker. It contains no feature code.

## Context you need

AC2 requires *A Fine Romance* to show a changed key signature at a specific bar. The chart has one key, `meta.key`. Neither `SectionSchema` nor `MeasureSchema` stores a key override. The existing key picker sets `meta.key` for the whole chart. Import and read-only share paths run the chart schema parser, which drops ad hoc key fields. Read [the chart schema](../../src/lib/schema.ts), [key picker](../../src/components/chord-chart/KeySigPicker.tsx) and [share parser](../../src/lib/cloudShare.ts).

A bar can carry a time signature override, so time changes do not have this blocker. The optional free-text `instruction` field has no key-change semantics. Treating it as one would introduce a new document convention outside the approved plan.

## Scope

- In this branch: dispatch acknowledgement and return handoff.
- Out: schema, chart data, application code, PDF, print and protected files. No fixture-only workaround.

## Acceptance criteria and proof

Baseline `b37e4b0` has the same app and scripts as the dispatch base. Checks ran locally on Linux, Node 22.23.5 and Chromium 156.0.8078.4 where applicable. No Compact candidate exists.

| Criterion | Result | Check and evidence |
| --- | --- | --- |
| AC1 | Not run for Compact or the new fixture | No 360/390/430 px layout or screenshots. Existing Full and print parity passed on `b37e4b0` as noted below. |
| AC2 | Fail on the base data model. Rendering not run. | `b37e4b0`, Node 22.23.5. Bundled `src/lib/schema.ts` with Rolldown and parsed an E♭ chart with `section.key: "Ab"`, `bar.key: "Ab"`, `bar.keyChange: "Ab"` and a 3/4 bar override. The parser returned `{"chartKey":"Eb","sectionHasKey":false,"barHasKey":false,"barHasKeyChange":false,"instruction":"Key: Ab","timeSignature":{"beats":3,"beatUnit":4}}`. |
| AC3 | Not run | No Compact rhythm fixture render or SVG ink gaps measured. |
| AC4 | Not run | No Compact long-chord fallback or overlap check. |
| AC5 | Not run | No toggle, persistence, fresh-profile, chart JSON or undo check. |
| AC6 | Not run | No Compact tap, Full edit or scroll-anchor click-through. |
| AC7 | Not run for Compact vs Full | No paired PDF export. Existing print parity passed on `b37e4b0`. |
| AC8 | Not run | No Compact read-only share replay. |
| AC9 | Not run | No 64-bar toggle timing at 4× CPU throttle. |
| AC10 | Not run | No lyrics toggle, layout or reload replay. |
| AC11 | Not run | No Stock swap, SVG gap or chart JSON replay. |
| AC12 | Not run | No stubbed Wake Lock replay. Real phones, Safari and physical Wake Lock remain unverified. |

No preview journey ran because the branch does not contain a Compact view.

## Verification

On `b37e4b0`, with Node 22.23.5, `npm ci --legacy-peer-deps` and `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` passed. Astro reported zero errors and 291 tests passed.

Must not break, Full and print:

- Baseline pass. `CHORDEE_BROWSER_MODULES=/tmp/chordee-0028-runner.iVB1D7/node_modules node scripts/layout-parity/snapshot.mjs` reported 63 line assignments, 14,039 numeric positions and maximum drift 0.00000 px on `b37e4b0`.
- Candidate rerun and the standalone *A Fine Romance* snapshot were not run because implementation stopped at the schema blocker.
- Deliberately broken run was not run. The required case is a Compact spacing token applied when `compact` is absent. The expected failure is a changed Full line assignment or drift over 0.5 px.

The `orch-deslop` pass covered the handoff and draft PR text. There was no code diff to clean up.

## Decisions and open question

Recommend deferring mid-chart key signatures to a separate work item. Keep the opening key and the already-supported time signature changes in 0027. If mid-chart keys are required in 0027, revise the spec and plan to authorize their chart representation and specify how edited, imported and shared charts supply them.

GBrain context: `projects/chordee` records the existing 0026 rhythm work and its unchanged chart data. The repository schema and parser probe establish this blocker. No GBrain write.
