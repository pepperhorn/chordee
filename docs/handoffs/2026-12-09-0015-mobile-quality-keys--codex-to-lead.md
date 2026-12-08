# Handoff: 0015 — Mobile chord keys and compatible partials (Codex → lead)

- **Date:** 2026-12-09 · **Type:** return · **Ledger:** 0015
- **Spec:** [0015](../specs/0015-mobile-quality-keys.md) · **Plan:** [T1](../plans/0015-mobile-quality-keys.md) · **Dispatch:** [Receiver ack](2026-12-09-0015-mobile-quality-keys--lead-to-codex.md#receiver-ack)
- **Branch:** `orch/0015-mobile-quality-keys` · **Worktree:** T3, `t3-d71eeabc-98bf54ef98285ddf` · **Port used:** 5350, stopped
- **PR:** [#17, draft](https://github.com/pepperhorn/chordee/pull/17)
- **Pinned baseline:** `f16bfd292fdc039e832c5e2112ad18dcc3e63911` · **Review regression baseline:** `8854ec2ae104ff83749034754fdfa4ea01e4811e`
- **Tested implementation after review fixes:** `7244ae177855f1ff53ccc19446ea820668476327`
- **Outcome:** done · **Status:** ready for exact-head re-review

## Goal and scope

Keep the mobile dock tap-first. Give its six primary keys a distinct palette and make incompatible partials unavailable without visible warnings. Offer each advanced option once. Changed only the two owned mobile components, mobile builder/partials logic and tests, scoped CSS, browser runner and guide, and the two handoffs. Compact desktop behavior, chart notation, shared parser, store, schema, playback, dependencies, CI and live services were not changed.

## Proof of done

1. **Visual hierarchy — pass.** On the pinned baseline, populated Fm7 showed “sus 7 unavailable” and a tooltip, and pressed F and min shared a red surface. On the candidate at 320×568 and 390×844, unsupported sus was neutral grey, natively disabled, and had no title or visible warning. The dim7 ninth was also disabled without text. The selected quality label retained a focus outline and gained an underline. Worst-case enabled label contrast was 6.29:1 in dark, 7.34:1 in light, and 15.13:1 in high contrast. Undo stayed at the baseline coordinates. The score beat stayed reachable, keys were at least 44×44 CSS pixels, the grid fit, and D♭ → quality remained available on a root draft. A disabled click did not add history.
2. **One grid — pass.** The baseline had two add2 buttons and two 6/9 buttons. The candidate has one Extensions & bass grid with 25 unique buttons and a slash-bass selector, with chart actions in a separate disclosure. All 25 button labels fit at both widths.
3. **Ninths — pass.** The local touch replay changed F9/A to F7♯9/A, exported the result, and one Undo restored F9/A. Both alterations exported as `b9#9`, and main 9 removed both in one write. Turning off only one kept the other. F13♯9 stayed a 13 and could restore its implied natural ninth without changing quality. Unit tests covered the major, minor, suspended and 11 mappings. The Nashville replay wrote degree 4 with `dom7` and `b9` after a rejected typed conflict.
4. **Standalone 6/9 — pass.** F9 and an active add blocked 6/9, then a plain F accepted it. With 6/9 written, 7, 9 and competing partials were disabled. Slash bass changed and undid independently, root and accidental changed normally, and min left 6/9 without clearing the bass.
5. **Omissions and adds — pass.** The baseline exported F9 with `#9`, `6/9`, both omissions and two adds. The candidate exported only the latest member of each group, toggled active choices off, and undid replacements in one step. The browser covered keypad add2 as an extension, imported add2 and add9 quality, and add11/add13. Existing fifth constraints and independent bass passed.
6. **One write and legacy safety — pass.** Score, field and exported JSON agreed. Imported conflicting chord JSON survived selection and rejected submits unchanged. Six letter-name conflicts and one Nashville conflict kept selection in place and showed explicit-submit feedback. Undo after rejected letter-name submits reverted the preceding import, not a hidden write. The full browser run also passed compact desktop, prior mobile-entry, Nashville, read-only, offline PDF and plain HTTP checks.

## Review fixes

The [review of `8854ec2`](https://github.com/pepperhorn/chordee/pull/17#pullrequestreview-6250686607) found two blockers. Both reproduced against that app build, then passed on the new implementation.

- **Keypad add2 — pass.** The old head wrote Fadd2 as a quality and then dropped the add on min. It also wrote Dadd2 immediately on a blank beat. Now add2 is a modifier. Both tap orders produce `Fmadd2` in the field and on the score and export the same chord. A blank D stays unwritten after add2, then min writes Dmadd2 and one Undo restores blank. Direct 9 from Fadd2 works. Imported Fadd2♯11/A remains unchanged on selection, then 7 and 9 keep the add, ♯11 and slash bass. One Undo per tap restores the prior chord, including the original imported quality. An add still replaces the previous add and prevents 6/9.
- **Pressed and disabled — pass.** The old head gave disabled selected and unselected keys identical colours. On the new build, the read-only Fm7♯11 keeps distinct pressed min and ♯11 in light, dark and high contrast. The imported F6/9add4 keeps its pressed 6/9 distinct from unavailable ♯9. The selected keys are underlined, disabled and 44px high. Unselected disabled keys remain grey, with no notices or titles. The disabled clicks made no writes, and the imported 6/9 export stayed unchanged.

## Verify with

Node 22.23.5 and plain `npm ci`. The full Node checks and six-viewport Chromium 156.0.8078.4 suite passed before and after orch-deslop. The final run reported zero type errors or warnings, seven rendered docs articles, passing PWA artifact checks, and 152 passing tests.

```bash
npm run check && npm run check:docs && node scripts/check-pwa.mjs && npm test
CHORDEE_BROWSER_MODULES=/tmp/chordee-0015-runner/node_modules CHORDEE_BROWSER_PORT=5350 \
  CHORDEE_BROWSER_PROOF=/tmp/chordee-0015-review-final-proof node scripts/check-editor-browser.mjs
CHORDEE_DIST=/tmp/chordee-0015-review-baseline-8854ec2 CHORDEE_BROWSER_MODULES=/tmp/chordee-0015-runner/node_modules \
  CHORDEE_BROWSER_PORT=5351 CHORDEE_BROWSER_PROOF=/tmp/chordee-0015-review-final-baseline \
  node scripts/check-editor-browser.mjs --mobile-partials-review-baseline
git diff --check main...HEAD
git diff --stat main...HEAD
```

- Candidate browser evidence: `/tmp/chordee-0015-review-final-proof/browser-evidence.json`, screenshots and exported chord fixtures in the same directory. Viewports were 320×568, 375×667, 390×844, 1280×800, 1366×768 and 1440×900.
- Before evidence: `/tmp/chordee-0015-review-final-baseline/mobile-partials-review.json` for both blockers and `/tmp/chordee-0015-original-baseline-rerun/mobile-partials-evidence.json` for the original 0015 issues. The reviewed runtime was built before any source edits.
- Orch-deslop removed unused browser helper outputs and records observed field and key states in the test evidence. The re-run also checked a direct ninth tap from Fadd2.

## Decisions made

- Convert an altered sus9 to sus4 plus its alteration. The shared model represents sus9 without a seventh. For 11 and 13, preserve the upper quality when adding or clearing an altered ninth.
- Use add9 only as a major quality because the model has no add9 suffix. The single add2 key stages or writes an extension. A typed or imported add2 quality projects as major for mobile building and carries add2 as an extension when its shape changes.
- An imported 6/9 extension can be turned off with the 6/9 key, but is never added by the mobile panel. Root and bass edits do not sanitize legacy harmony. Explicit full-chord mobile text runs compatibility checks on the shared resolver result before the existing store action.

## Known gotchas and follow-ups

- GBrain `default:projects/chordee` records the 0014 tap-first intent and the 0015 operator feedback. The repo spec and plan govern this implementation. No GBrain write was made by the implementer.
- No open scope questions. Exact-head re-review and hosted CI remain lead gates. The earlier spelling round-trip observation remains out of scope. Chromium touch emulation does not establish physical phone or native keyboard behavior. Nothing was watched, merged or deployed.
