# 0027 — Mobile compact view

- **Status:** approved
- **Ledger:** 0027 · **Plan:** not started
- **Author:** lead · **Date:** 2026-12-10

## Problem

On a phone, the chart is laid out like a printed lead sheet: every beat carries a slash, the stave takes vertical room, and chord symbols stay at print size. Four bars rarely fit on one line, so a 32-bar tune breaks into many short systems and the symbols are hard to read on a music stand.

Players reading from a phone expect a compact reading view such as the iReal Pro screenshot the operator supplied (*A Fine Romance*): four bars per line, large chord symbols with smaller stacked qualities, and nothing on plain quarter-note beats. Our full view is correct for print and editing, but it is not a good reading view on a small screen.

## Goals

- Add a **Compact** view that fits four bars per system on a typical phone in portrait, about 360–430 CSS px wide.
- Hide plain quarter-note slashes, the most common markings, so the chord symbols carry the bar.
- Keep every rhythm that carries meaning. Anticipations, pushes, stops, rests, ties, held notes and articulations must stay visible, and the marcato wedge `^` is the most important of these.
- Draw chord symbols noticeably larger and heavier than in the full view, with the extension or quality reduced and stacked, as in the reference.
- Provide one obvious switch between Compact (read on a gig) and Full (edit and print). Switching must never change chart data.

## Non-goals

- Changing the full view, print output or PDF export. PDF stays full view. Compact PDF is a possible follow-up.
- A new chart data model, or any change to saved JSON.
- Copying the iReal Pro look. The reference shows density and hierarchy only. Use our fonts (Petaluma by default) and our barline and rehearsal-mark styling.
- Tablet or desktop layouts, beyond the toggle working there if someone uses it.
- Auto-scroll, page turning or playback following. Possible follow-ups for gig use.

## User-visible behaviour

### The switch
- A **Compact / Full** toggle sits in the app's header bar, visible in both modes. Its state is clear at a glance (segmented control or labelled toggle, not an unlabelled icon).
- The choice is a per-device view preference, stored with other UI preferences. It is not saved into the chart, not shared, and not undoable. It persists across reloads and across charts.
- Every device, phones included, opens in Full by default. Compact is opt-in with the toggle, and the last choice is remembered on that device.
- Read-only shared charts get the same toggle and the same default.
- Switching keeps the scroll position anchored to the bar at the top of the viewport.

### What Compact hides
- A beat slot whose only content is a plain quarter slash: no rest, tie, articulation, authored non-quarter duration, or beam into a neighbouring rhythm.
- Full-width stave lines. The first system starts with a short stave stub carrying the clef, key signature and time signature. Later systems show a key signature only where the key changes. Bars on systems without a stub take the extra width.
- The space reserved for empty slash beats. The engine's minimum beat width for hidden slots drops to what the chord symbol needs.

### What Compact keeps
- Clef and key signature on the first system, and again at a key change.
- Chord symbols, no-chord (`N.C.`), Nashville numbers when the notation display shows them, barlines, repeats, voltas, codas and segnos, section names, rehearsal marks, time signatures where they change, and chart header text.
- **Rhythm that carries meaning**, drawn in a slim rhythm lane under the chord symbols for that bar only:
  - articulations: marcato wedge, accent, staccato, legato or tenuto, and any others the schema accepts
  - rests of any duration
  - ties, including ties across barlines
  - eighth, sixteenth, triplet and other subdivided rhythms (anticipations and pushes), with their beams
  - half, dotted and whole durations from 0026 when they differ from a run of plain quarters
- Rhythm is decided per system. A system whose bars hold only plain quarter slashes shows no slashes. If any bar in the system has other rhythm, the whole system shows its slash row, plain quarters included, so the beat reads across the line. Plain quarter slashes are drawn without stems. A stand-alone quarter hit authored with a stem (`slash.stem: true`) keeps its stem and its articulation, so kicks and stops stand out. Eighths, sixteenths, half notes and other durations keep their stems, beams and flags.
- Lyrics are hidden by default in Compact. A **Lyrics** toggle next to the Compact/Full switch shows them on one small line under the chords, and under the rhythm row when one is shown. Like the view mode, it is a per-device preference. Showing lyrics may reduce bars per system only when a bar's lyric cannot fit. Charts without lyrics don't show the toggle.

- **Rhythm spacing.** Place events on the beat grid, then enforce clear space by ink. Each notehead, stem, flag, beam end and rest glyph has measured left and right extents. A later event moves right until there are at least about 4 px between them, for example an eighth's flag and the following rest. Rests are centred on their beat. Stems and flags clear the chord row above by at least 4 px. When the moves push past the barline, the bar is too narrow for its rhythm, and the system falls back to fewer bars, like chord overflow.

### Chord symbols
- A Compact setting, **Chord symbols: Compact | Stock**, picks the style. **Compact** is the default and is described below. **Stock** draws the same spelling as Full (`m7`, `dim7`, `maj7`, inline accidentals) with Compact's size hierarchy: the root letter and `/bass` at the Compact root size, and everything after the root letter at 60% of it, on the root baseline (0030). The setting is a per-device preference stored with the view mode, and it never changes chart data or Full, print or PDF output.
- Compact style keeps `m` for minor, because it reads better than a dash at a distance. It uses jazz symbols from the score's text SMuFL font (PetalumaText by default) for `°` diminished, `ø` half-diminished and `Δ` major seventh.
- **Character spacing:** `m` and the jazz symbols sit close to the root (about 0.04 em). Digits keep a measured gap, about 0.12 em of the suffix size, wherever they meet a letter or symbol (`°7`, `ø7`, `Δ7`, `m7`). A raised accidental is stacked above the suffix so that its lowest ink clears the suffix's tallest ink by at least 2 px (`E♭6`, `B♭7`, `F♯°7`). Spacing comes from measured glyph bounds (advance width and ink ascent and descent), not fixed offsets tuned for one font.
- Root letters are drawn at about 1.6× the full-view chord size. Fit comes from tighter page margins (about 6 px), bar padding (about 3 px) and system gaps, not smaller chords. Qualities and extensions are about 60% of the root size, raised or stacked as in the reference (`C♯°7`, `F♯ø7`, `Dm7`, `FΔ7`).
- Accidentals use the score's SMuFL glyphs, as in 0013, sized to the root.
- With two chords in a bar, each takes half the bar's width. With three or four, the bar's width is split by beat position. A symbol never overlaps the next one or the barline. If it would, the system breaks earlier (three bars) rather than shrinking text below a legibility floor.
- Optional bracketed changes from 0025, if they have shipped, follow the same scaling and stay visibly subordinate.

### Layout
- Bars per system aim for **4**. They fall to 3 or 2 only when a bar's measured chords cannot fit in an equal share at full Compact size, and never exceed 4. After a fallback, the rest of the section is balanced (four bars left at three per line become 2 + 2, not 3 + 1). Section starts still begin a new system.
- Bars in a system have equal width, as in the reference, unless a bar holds more chords than fit in its share.
- System height is set by the chord symbols plus the rhythm lane when present. Systems without visible rhythm are shorter.

### Reading, not editing
- While Compact is open and visible, keep the screen on with the Screen Wake Lock API. Request the lock again when the page becomes visible, and release it when leaving Compact. Where the API is missing or the request is refused (some browsers, battery saver, iOS outside an installed PWA), carry on silently with no error or prompt.
- Compact is a reading view for performing, such as on a gig. It never edits the chart.
- In Compact, the mobile chord entry dock, bar actions, selection handles and edit-only toolbar items are hidden. Taps on the chart do not select or open inputs.
- To edit, the user switches to Full. Switching back to Compact keeps the scroll position on the same bar.
- The chart fills as much of the screen as possible. Only the Compact/Full toggle and minimal navigation stay visible.

## Constraints

- Compact is a second set of options for the layout pipeline (`computeLayout`). Line breaking, justification and measurement stay in the engine (`src/lib/layout/`), so hit-testing and chord input positioning stay correct. No CSS reflow in the chart area.
- Pure function: chart and view options in, `LayoutResult` out. Full-mode output must be byte-identical to today's for existing fixtures.
- Measurement caches must be keyed by mode and font size so switching does not reuse full-size widths.
- Switching modes on a 64-bar chart must not cause a visible stall on a mid-range phone. Target under 100 ms to re-layout.
- Keep contextual class names. Compact elements carry `chart--compact` or `*-compact` hooks for tests.
- No schema change. The view preference does not go into `ChordChartSchema`.

## Acceptance criteria

- [ ] AC1 — With an *A Fine Romance* fixture (32 bars, 1–2 chords per bar, plain quarters) at 360, 390 and 430 px portrait, Compact shows exactly 4 bars per system for every section, matching the reference's eight systems. Full view at the same widths is unchanged against its current snapshot.
- [ ] AC2 — In that fixture, Compact draws no slashes and no full-width stave. In a flat key (e.g. E♭), only the first system shows the clef and key signature, and a bar with a time-signature override shows the new time signature at that bar. (Charts store one key, so mid-chart key changes are out of scope until the schema supports them; see ledger S33.) Chord root letters render at least 1.5× their full-view height, measured from the SVG.
- [ ] AC3 — No rhythm glyph touches another or the chord row. An eighth with a flag followed by a quarter rest (`♩ 𝄾♪ 𝄽 𝄽`), and a stemmed quarter hit followed by a quarter rest and a half rest, each show at least 4 px of clear space at 360 px. A fixture bar containing a stemmed quarter hit with a marcato wedge, an accented eighth anticipation tied over the barline, a quarter rest, and a half note (0026) shows all of them in Compact, with beams and ties correct, and stays legible at 360 px. Plain-quarter bars in the same system show their slashes; a system of only plain quarters shows none.
- [ ] AC4 — A bar with four chords, and a bar with long altered symbols (`F♯ø7/C`, `B♭7(♯9♭13)`), never overlap each other or the barline at 360 px. The system falls back to fewer bars instead.
- [ ] AC5 — The toggle switches Compact ↔ Full without changing chart JSON or the undo stack. The choice survives a reload. A fresh profile opens in Full at both phone and desktop widths.
- [ ] AC6 — In Compact on a phone, the entry dock and edit controls are hidden, and tapping the chart does not select or edit anything. Switch to Full, edit a chord, then switch back to Compact. The edit shows, and the view returns to the same bar.
- [ ] AC7 — PDF export while in Compact produces the same file as it does in Full.
- [ ] AC8 — Read-only shared charts show the toggle and render Compact correctly.
- [ ] AC10 — On a chart with lyrics, Compact opens with lyrics hidden. The Lyrics toggle shows them without overlapping chords or rhythm at 360 px, and the choice survives a reload.
- [ ] AC11 — With Chord symbols set to Stock, Compact draws `Fm7`, `Edim7`, `Abmaj7` and `Am7b5` exactly as Full spells them, with the root letter at the Compact size and the rest at 60% of it. Switching back to Compact style restores `Fm7`, `E°7`, `AbΔ7` and `Aø7`, with a visible gap between each symbol and its digit at 360 px. Neither change alters chart JSON or Full view.
- [ ] AC12 — In Chromium with Wake Lock available, entering Compact acquires a `screen` wake lock, leaving Compact releases it, and the lock is requested again after the tab becomes visible. With the API stubbed as missing or rejecting, Compact renders normally with no console error or user prompt.
- [ ] AC9 — Re-layout after toggling a 64-bar chart takes under 100 ms in a throttled (4× CPU) Chromium profile.

## Decisions (2026-12-10, operator)

- Key signature on the first line only, and again at a key change.
- Never drop rhythm. A system with any non-quarter rhythm shows its full slash row, plain quarters included. All-quarter systems show no slashes.
- Gain the space from tighter margins and padding, not by shrinking chord symbols.
- Compact is a read-only performance view. Editing happens in Full.
- Lyrics are hidden by default in Compact, with a toggle to show them.
- Every device, phones included, opens in Full. Compact is opt-in.
- The Compact/Full switch lives in the header bar.
- Compact defaults to jazz chord symbols with small stacked qualities, keeping `m` for minor and leaving clear spacing around digits. A Compact setting switches to the stock spelling.
- Compact keeps the screen on where the browser allows it (Screen Wake Lock), and fails silently elsewhere. Chordee is a PWA, so there is no native fallback.
- Plain quarter slashes are stemless. Stemmed quarter hits (`slash.stem`) keep their stems.
- Mockup reviewed before the build: `docs/specs/assets/0027-compact-mockup.html`.

## Open questions

None.
