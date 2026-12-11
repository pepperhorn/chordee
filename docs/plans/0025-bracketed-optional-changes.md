# Plan 0025 — Bracketed optional chord changes

- **Spec:** [../specs/0025-bracketed-optional-changes.md](../specs/0025-bracketed-optional-changes.md)
- **Base:** `main` after 0031 (bars per line) merges. Both change the layout engine and the renderer.
- **Verification (whole item):** `npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test`, plus the browser and PDF proofs below

## Approach

1. **Schema (one optional pair on the slot).** Add `optional: z.object({ chord: ChordSchema, groupId: z.string() }).optional()` to `BeatSlotSchema` (`src/lib/schema.ts:36`).
   - An optional chord's onset is its slot, so a primary chord and an optional chord at the same onset share a slot.
   - A group is every slot in one section with the same `groupId`, in position order. The first slot carries `(` and the last carries `)`.
   - An optional-only slot has `chord: null`. It must not create a primary attack, rest or symbol (spec constraint). Slash and rhythm logic ignore `optional`.
   - No other schema change. Older builds drop the field when they save (accepted in the spec).
2. **Group helpers.** A pure module (e.g. `src/lib/optionalGroups.ts`):
   - list a section's groups
   - each group's first and last slot
   - validation: same section, no overlap, no nesting
   - endpoint moves when an endpoint chord is deleted
   - trimming when a meter shortens a bar

   Unit-test every spec rule.
3. **Layout.**
   - An optional row above the chord row, on the same beat grid, gets its own height only on systems that have optional chords.
   - Measure each optional chord through Pretext (`measureRich`), and the brackets as part of the first and last items' ink.
   - Optional chords never widen a bar beyond its existing need. If one would collide, the optional row shifts within the beat. It never changes bars per line, in Compact or in Full auto.
   - When a group wraps across a system or a page, each part keeps its own brackets only at the true endpoints, and the continuation gets a light leading or trailing tie mark (for example `…`) so it reads as one group.
   - Use 0031's packer as is.
4. **Rendering.**
   - Optional chords are visibly subordinate and readable in monochrome without colour: smaller (about 0.8× the chord size) and lighter in weight or italic, with brackets.
   - Compact draws them with the Compact formatter at the Compact suffix hierarchy, in the optional row.
   - Nashville display numbers them against `meta.key`, inside the same brackets.
5. **Editing.**
   - A slot's actions gain **Add optional chord…**. It opens chord entry for `optional.chord`, starting a new group or extending the adjacent one. There are also **End group here** and **Remove optional chord**.
   - Each action is one undo step.
   - Read-only and Compact show groups and offer no edits.
6. **I/O.**
   - JSON round-trips the field.
   - Markdown export writes the group after the bar's primary chords as `[opt: (F#dim Bm7b5/F)]` with beat positions.
   - Playback, voicings and audition ignore `optional`.

## Tasks

### T1 — single task
- **Depends on:** 0031 merged
- **Route:** implement (default), Codex
- **Owns:**
  - `src/lib/schema.ts` (the `BeatSlotSchema` field only)
  - new `src/lib/optionalGroups.ts` and its tests
  - `src/lib/layout/**`
  - `src/components/chord-chart/**`
  - `src/lib/store.ts` (optional-chord actions and their effects on bar operations)
  - `src/lib/io.ts` (Markdown export of groups)
  - `src/lib/pdfExport.ts`, only if print reads slots directly
  - fixtures (*April Showers*) and a browser check script under `scripts/`
  - additions to `scripts/layout-parity/`
- **Acceptance:** spec AC1–AC4, plus the Compact section and the resolved decisions
- **Verify:**
  - the whole-item command
  - parity: charts without optional chords show zero drift in Full, Compact and print, and PDFs are byte-identical
  - the *April Showers* fixture in Full at 390 and 1280 px, in Compact at 360 px, and in the PDF
  - the AC2 cases: single chord, adjacent groups, crossing a barline, wrapping
  - the AC3 edit round trip (Undo/Redo, JSON, read-only)
  - a check that primary audition output is unchanged

## Risks
- **The optional row's height on wrapped systems.** Missing its reservation overlaps rehearsal marks. AC4 compares the screen and the PDF.
- **Endpoint rules under bar operations** (delete, move, meter change). The helpers own these, and every store bar operation must call them.
