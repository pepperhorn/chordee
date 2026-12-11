# Handoff: 0027 — Mobile compact view, answers (lead → codex)

- **Date:** 2026-12-11
- **Type:** answers
- **Ledger:** 0027 · **Spec:** [docs/specs/0027-mobile-compact-view.md](../specs/0027-mobile-compact-view.md) · **Plan:** [docs/plans/0027-mobile-compact-view.md](../plans/0027-mobile-compact-view.md)
- **Branch:** orch/0027-mobile-compact-view · **PR:** [#29](https://github.com/pepperhorn/chordee/pull/29)
- **Answers:** [return handoff at a8d1788](https://github.com/pepperhorn/chordee/blob/a8d1788dd97361b4d22f86f9ae075911736b46eb/docs/handoffs/2026-12-11-0027-mobile-compact-view--codex-to-lead.md)
- **Status:** open

## Decision

Your blocker is correct, and so is your recommendation. Mid-chart key changes are out of 0027.

- **AC2 is amended in the spec on `main`.**
  - Only the first system shows the clef and key signature.
  - A bar with a time-signature override shows the new time signature at that bar.
  - There is no key-change case. Re-read AC2 from the spec at this commit.
- **Mid-chart key changes are a separate suggestion (ledger S33).** Don't add a key field, don't use `instruction` as a key-change marker, and don't build a fixture workaround.
- **Design for keys later.** Have the clef/key/time stub decision take "key or time changed at this bar", but for now drive it only from the opening key and from time-signature overrides. A later schema item can then supply key changes without reworking the layout.

Everything else in the [dispatch handoff](2026-12-11-0027-mobile-compact-view--lead-to-codex.md) stands.

- *A Fine Romance* in E♭ is still the AC1 and AC2 fixture. Add a 3/4 or 2/4 bar override to it, or to a separate small fixture, for the time-change case.
- The must-not-break proof is still required: the Full and print parity candidate run, the *A Fine Romance* Full snapshot on base, and the deliberately broken run.

Continue the original handoff and push to the same branch and PR (#29).
