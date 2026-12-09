# Handoff: 0017 — Don't repeat the boxed rehearsal mark (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Outcome:** done · **Ledger:** 0017
- **Branch:** `orch/0017-rehearsal-label` · **Worktree:** `t3-a7d7c1c4-f7754993cd0548ce` · **Port:** 5370
- **Base:** `44a31c637ef7696355ea267da88c565723e0eef6` · **Code:** `b66eed905d1f38a9133166c1835051562de104b9`
- **Review:** Draft PR for this branch against `main`. Scope from the [dispatch handoff](2026-12-09-0017-rehearsal-label--lead-to-codex.md).

## Proof of done

- **Sample:** Chromium 156 at 1280×800 and DPR 2 showed boxed A plus adjacent A on the base, then just boxed A on the candidate. B behaved the same way. The exported sample JSON matched across builds apart from generated IDs and the style export timestamp.
- **Editing:** Clicking the boxed A showed its section highlight and opened the section controls. Editing the name to ` A `, the mark to `A `, and navigation to Fine retained the box and Fine without a duplicate. Lowercase `b` alongside boxed B stayed visible. Verse rendered both with and without a mark. Edited JSON preserved the exact label strings and all 16 bars.
- **Print and PDF:** Print media, the PDF source SVG, and the two actual page SVGs used to render each download agreed. The mixed export retained the A box, Fine, and Verse beside boxed B. The unchanged browser harness passed, including pixel-identical two-page online and warm-offline PDFs.
- **Verify:** Node 22.23.5 plain `npm ci`, then `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test` (152 tests). Reviewed the diff and prose with orch-deslop and reran Node, the shared browser runner, and the focal replay. Local proof in `/tmp/chordee-0017-proof.o2dX2N/final/`. Candidate replay uses the built preview on port 5370 and the separate base build on 5371.
- **Scope:** Only SectionHeader and the two 0017 handoffs changed. No stored-data, controls, layout, export code, or shared browser script edits. No deployment.

## Decisions and follow-up

- Compare trimmed strings case-sensitively in the shared SVG renderer. Render the original strings wherever visible. GBrain context: `default:projects/chordee` (SVG editor and PDF export).
- Existing PDF bug, out of scope: selecting a section header then downloading removes that whole header from the final page SVG on both base and candidate. The preview's hidden source still contains it. `stripSelectionArtifacts` matches the wrapper's selected class. The mixed PDF check moved selection to a chord slot before download.
- No open scope questions. Hosted CI and independent review belong to the lead.
