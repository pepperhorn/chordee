# Handoff: 0030 — [quick] Compact digit gap after root (lead → codex)

- **Date:** 2026-12-11
- **Type:** quick
- **Ledger:** 0030 (from suggestion S34)
- **Branch:** orch/0030-compact-digit-gap · **Worktree:** created by T3
- **Base commit:** the commit that adds this handoff
- **Port (if running a server):** 5500
- **Status:** open

## Goal

In Compact chord symbols, a suffix that **starts with a digit** directly after the root (`C7`, `F6`, `B♭9`, `G13`) gets the 0.12 em digit gap, not the 0.04 em root gap. Today `src/lib/chordCompact.ts:94` always uses `size * 0.04`, so with a Bravura + Georgia font override `C7` nearly touches at 360 px ([0027 r3 suggestion 1](https://github.com/pepperhorn/chordee/pull/29#pullrequestreview-6291262436)). This follows the spec rule in [0027](../specs/0027-mobile-compact-view.md): "a digit next to a letter or symbol about 0.12 em".

Everything else stays as it is:
- `m`, `°`, `ø` and `Δ` keep the 0.04 em gap.
- The stacked root accidental keeps its ink-clearance rule. With the wider gap, check it still clears the suffix ink by at least 2 px.
- Stock style is unchanged.

## Files you own

- `src/lib/chordCompact.ts`
- `src/lib/chordCompact.test.ts`
- your ack in this file and your return handoff `docs/handoffs/2026-12-11-0030-compact-digit-gap--codex-to-lead.md`

Don't touch anything else. 0029 is in flight in `src/lib/layout/**` and `src/components/chord-chart/**`.

## Acceptance criteria

- [ ] A unit test: for `C7`, `F6`, `B♭9`, `G13` and `Ab6`, the gap from the root's right edge to the first suffix piece is 0.12 em. For `Cm7`, `E°7`, `AΔ7` and `Bø7` it stays 0.04 em. The test fails on the base and passes on your head.
- [ ] For `B♭6` and `E♭7`, the accidental still clears the suffix ink by at least 2 px (existing rule).
- [ ] Stock-style output is unchanged (existing tests pass).
- [ ] Full and print are unaffected: the `scripts/layout-parity/` runner shows zero drift.

## Verify with

```bash
export PATH=$HOME/.nvm/versions/node/v22.23.5/bin:$PATH
npm ci --legacy-peer-deps
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
```

Also take one Compact screenshot at 360 px of `C7 F6 B♭9 Cm7`, with the default fonts and with the Bravura + Georgia override. Record it in the return handoff.

## Receiver ack

I’ll change the Compact root-to-suffix gap to 0.12 em only when the suffix starts with a digit. I’ll keep the 0.04 em quality-symbol gap, accidental clearance and Stock style unchanged. I’ll edit only the owned implementation, test and handoff files, and verify the regression on the dispatch base and candidate, Full and print parity, and both font setups at 360 px. No open questions.

Scope addendum from the lead: Stock keeps the exact `formatChord` spelling and uses the Compact size hierarchy and spacing. The root and slash bass stay full size. The root's plain-text accidental, quality and extensions move to the 60% suffix size. String-only inputs stay unchanged. I’ll test the requested Stock spellings and sizes, compare Autumn Leaves bar packing at 360 px, and rerun Full and print parity. The owned files are unchanged.
