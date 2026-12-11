import type { LayoutSectionHeader } from "@/lib/layout/types"
import { useChartStore } from "@/lib/store"
import { useFontConfigField, useEffectiveScale } from "@/lib/fontConfigContext"
import { printTextMeasurer } from "@/lib/layout/printWidths"
import { useGlyphMetrics } from "@/lib/glyphs/useGlyphMetrics"

interface SectionHeaderProps {
  header: LayoutSectionHeader
  print?: boolean
  compact?: boolean
}

export function SectionHeader({ header, print = false, compact = false }: SectionHeaderProps) {
  const rehearsalFont = useFontConfigField("rehearsal")
  const rehearsalSize = useFontConfigField("rehearsalSize")
  const rehearsalColor = useFontConfigField("rehearsalColor")
  const setSelection = useChartStore((s) => s.setSelection)
  const selection = useChartStore((s) => print || compact ? null : s.ui.selection)

  const isSelected = selection?.sectionId === header.sectionId && selection?.type === "section"
  const showSectionName = !header.rehearsalMark || header.text.trim() !== header.rehearsalMark.trim()
  const scale = useEffectiveScale("rehearsalSize")
  const metrics = useGlyphMetrics()
  const sectionFontSize = Math.round(metrics.sectionFontSize * scale)
  const rehearsalFontSize = Math.round(metrics.rehearsalFontSize * scale)
  const boxSize = Math.round(20 * scale)
  const boxPadding = Math.round(4 * scale)
  const markWidth = print && header.rehearsalMark
    ? Math.max(boxSize, printTextMeasurer()(header.rehearsalMark, `700 ${rehearsalFontSize}px ${rehearsalFont}, serif`))
    : boxSize
  const boxWidth = markWidth + boxPadding * 2

  const handleClick = () => {
    setSelection({
      type: "section",
      sectionId: header.sectionId,
    })
  }

  return (
    <g
      className={`section-header ${isSelected ? "section-header--selected" : ""}`}
      data-section-id={header.sectionId}
      data-rehearsal-size={rehearsalSize}
      transform={`translate(${header.x}, 0)`}
      onClick={compact ? undefined : handleClick}
      style={compact ? undefined : { cursor: "pointer" }}
    >
      {/* Selection highlight */}
      {isSelected && (
        <rect
          className="section-selection-highlight"
          x={-4}
          y={-4}
          width={header.width + 8}
          height={boxSize + 8}
          fill="hsl(var(--chart-primary))"
          opacity={0.08}
          rx={3}
        />
      )}

      {/* Rehearsal mark box */}
      {header.rehearsalMark && (
        <g className="section-rehearsal-mark">
          <rect
            className="section-rehearsal-box"
            x={0}
            y={0}
            width={boxWidth}
            height={boxSize}
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            rx={2}
          />
          <text
            className="section-rehearsal-label"
            x={boxWidth / 2}
            y={boxSize - boxPadding}
            textAnchor="middle"
            fontSize={rehearsalFontSize}
            fontWeight={700}
            fontFamily={`${rehearsalFont}, serif`}
            fill={rehearsalColor ?? "currentColor"}
          >
            {header.rehearsalMark}
          </text>
        </g>
      )}

      {/* Section name */}
      {showSectionName && (
        <text
          className="section-name"
          x={header.rehearsalMark ? boxWidth + 8 : 0}
          y={Math.round(boxSize * 0.8)}
          fontSize={sectionFontSize}
          fontWeight={700}
          fontFamily={`${rehearsalFont}, serif`}
          fill={rehearsalColor ?? "currentColor"}
        >
          {header.text}
        </text>
      )}

      {/* Navigation mark */}
      {header.navigation && (
        <text
          className="section-navigation-mark"
          data-navigation={header.navigation}
          x={header.width - 8}
          y={print && showSectionName ? boxSize + Math.round(12 * scale) + 4 : Math.round(boxSize * 0.8)}
          textAnchor="end"
          fontSize={Math.round(12 * scale)}
          fontStyle="italic"
          fontFamily={`${rehearsalFont}, serif`}
          fill={rehearsalColor ?? "currentColor"}
          opacity={0.6}
        >
          {formatNavigation(header.navigation)}
        </text>
      )}
    </g>
  )
}

function formatNavigation(nav: string): string {
  const labels: Record<string, string> = {
    segno: "\uD834\uDD0B",
    coda: "\uD834\uDD0C",
    dsCoda: "D.S. al Coda",
    dsSegno: "D.S.",
    dcCoda: "D.C. al Coda",
    dcFine: "D.C. al Fine",
    fine: "Fine",
    toCoda: "To Coda",
  }
  return labels[nav] ?? nav
}
