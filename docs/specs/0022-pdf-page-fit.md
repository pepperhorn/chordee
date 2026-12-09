# 0022 — Fit PDF bars without cutting off notation

- **Status:** approved · **Date:** 2026-12-09 · **Ledger:** 0022
- **Plan:** [Implementation](../plans/0022-pdf-page-fit.md)

On mobile, the operator saw notation cut at the PDF page edges and could not get four bars onto a line on A4 even with a quarter-inch margin. The PDF preview and download should show the same complete chart.

1. **Four bars on A4.** The built-in Autumn Leaves sample in A4 portrait with 0.25″ margins and **4** selected should have four measures on each complete eligible line, with section starts and a short final line respected. Honor the exact fractional margin in geometry and the form. Don't compress text into neighboring bars or silently increase the margin.
2. **Allow scaling.** When the requested count does not fit at native size, add an explicit, accessible **Allow scaling** toggle, off by default. On, shrink only as much as needed to fit the selected count, respecting page bounds and the paper margins. Off, keep native size and use fewer bars where necessary, with a short, accurate hint only when the requested count can't fit. Auto keeps its normal fit behavior. Never silently clip ink to achieve the count. Treat preview zoom and output scaling as different controls.
3. **Preserve printed notation.** Preview and downloaded PDF agree on bars, page breaks, margins, and layout size. Clefs, key and time signatures, first and last barlines, tall or wide annotations, and section marks remain inside the printable area. Handle selected beats, measures and sections without leaking highlights or removing the selected notation. No chart edits should be required to export.
4. **Preserve export features.** Keep the existing paper choices, orientations, justification, multi-page heading/footer, brand/QR behavior, and offline PDF path. No changes to the editor's regular chart layout or zoom, signed-in operations, dependencies, production, or deployment.

The mobile proof must use a real preview and a downloaded file, not only the layout model. Physical printer margins are not part of PDF geometry.
