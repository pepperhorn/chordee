/**
 * BeamedSlashGroup renders a group of slashes with proper beaming.
 * Noteheads are diagonal slash lines matching the individual Slash component.
 * Beams are SVG polygons. Supports stem-up and stem-down.
 *
 * Beam, stem and notehead geometry comes from the active music font's SMuFL
 * engraving defaults via useGlyphMetrics() — see lib/glyphs/registry.ts. The
 * numbers used to be hand-tuned constants in this file.
 */
import { useGlyphMetrics } from "@/lib/glyphs/useGlyphMetrics"
import { useFontConfigField } from "@/lib/fontConfigContext"
import { smuflChar, type SmuflGlyphName } from "@/lib/glyphs/registry"
import { beamFlag, beamLevels } from "@/lib/layout/rhythmGlyphs"

export { beamLevels }

interface BeamedSlashGroupProps {
  slotCount: number
  division: string
  width: number
  x: number
  y: number
  articulations?: string[]
  rests?: boolean[]
  stemDirection?: "up" | "down"
  figure?: FigureNote[]
}

export interface FigureNote {
  index: number
  cx: number
  isRest: boolean
  articulation: string
  levels: number
  marcatoY?: number
}

/** Rest glyph appropriate to each beamed division. */
function restGlyphFor(division: string): SmuflGlyphName {
  switch (division) {
    case "sixteenth":
    case "sixteenthTriplet":
      return "rest16th"
    case "thirtySecond":
      return "rest32nd"
    default:
      return "rest8th"
  }
}

export function BeamedSlashGroup({
  slotCount,
  division,
  width,
  x,
  y,
  articulations = [],
  rests = [],
  stemDirection = "up",
  figure,
}: BeamedSlashGroupProps) {
  const metrics = useGlyphMetrics()
  const musicFont = useFontConfigField("clef")

  const NH_WIDTH = metrics.slashNoteheadWidth
  const NH_HEIGHT = metrics.slashNoteheadHeight
  const NH_STROKE = metrics.slashNoteheadThickness
  const STEM_LENGTH = metrics.stemLength
  const STEM_THICKNESS = metrics.stemThickness
  const BEAM_THICKNESS = metrics.beamThickness
  const ARTIC_OFFSET = metrics.articulationOffset
  // SMuFL publishes beamSpacing as the GAP between beams, so the distance
  // between successive beam edges is thickness + gap.
  const BEAM_PITCH = metrics.beamThickness + metrics.beamSpacing

  const levels = beamLevels(division)
  if (!figure && (levels === 0 || slotCount <= 1)) return null

  const isUp = stemDirection === "up"
  const beamDirection = isUp ? -1 : 1
  const slotWidth = width / slotCount

  const notes: FigureNote[] = figure ?? Array.from({ length: slotCount }, (_, i) => ({
    index: i,
    cx: i * slotWidth + slotWidth / 2,
    isRest: rests[i] ?? false,
    articulation: articulations[i] ?? "none",
    levels,
  }))
  const activeNotes = notes.filter((note) => !note.isRest)
  const isBeamed = activeNotes.length >= 2

  const nhY = -NH_HEIGHT / 2

  const stemStartY = isUp ? nhY : nhY + NH_HEIGHT
  const beamY = stemStartY + beamDirection * STEM_LENGTH
  const beamInnerY = (level: number) => beamY + beamDirection * level * BEAM_PITCH
  const beamOuterY = (level: number) => beamInnerY(level) + beamDirection * BEAM_THICKNESS
  const stemAttachX = (nhX: number) => isUp ? nhX + NH_WIDTH : nhX
  const noteStemX = (note: FigureNote) => stemAttachX(note.cx - NH_WIDTH / 2)
  const beams = []
  if (isBeamed) {
    const maxLevels = Math.max(...activeNotes.map((note) => note.levels))
    for (let level = 0; level < maxLevels; level++) {
      for (let i = 0; i < activeNotes.length; i++) {
        const first = activeNotes[i]
        if (first.levels <= level) continue
        let last = i
        while (activeNotes[last + 1]?.levels > level) last++
        const sx = noteStemX(first)
        let x1 = sx - STEM_THICKNESS / 2
        let x2 = noteStemX(activeNotes[last]) + STEM_THICKNESS / 2
        if (last === i) {
          const neighbor = activeNotes[i + 1] ?? activeNotes[i - 1]
          const distance = noteStemX(neighbor) - sx
          const hook = Math.sign(distance) * Math.min(7, Math.abs(distance) / 3)
          x1 = Math.min(x1, sx + hook)
          x2 = Math.max(x2, sx + hook)
        }
        beams.push({ level, x1, x2 })
        i = last
      }
    }
  }

  return (
    <g
      className={`beamed-slash-group beamed-slash-group--${division} beamed-slash-group--stem-${stemDirection}`}
      data-division={division}
      data-slot-count={slotCount}
      data-stem-direction={stemDirection}
      transform={`translate(${x}, ${y})`}
      pointerEvents="none"
    >
      {notes.map((note) => {
        if (note.isRest) {
          return (
            <text
              key={note.index}
              className="beamed-slash-rest"
              x={note.cx}
              y={4}
              textAnchor="middle"
              fontSize={14}
              fontFamily={`${musicFont}, Petaluma, Bravura, serif`}
              fill="currentColor"
              opacity={0.6}
            >
              {smuflChar(restGlyphFor(division))}
            </text>
          )
        }

        const nhX = note.cx - NH_WIDTH / 2
        const sx = stemAttachX(nhX)
        const marcatoY = note.marcatoY ?? (isUp ? beamY - 3 : beamY + 3)
        const marcatoPeak = note.marcatoY === undefined
          ? (isUp ? beamY - 7 : beamY + 7) : note.marcatoY + beamDirection * 4

        return (
          <g key={note.index} className="beamed-slash-note" data-slot-index={note.index} data-flag-count={note.levels}>
            {/* Slash notehead */}
            <line
              className="beamed-slash-notehead"
              x1={nhX}
              y1={nhY + NH_HEIGHT}
              x2={nhX + NH_WIDTH}
              y2={nhY}
              stroke="currentColor"
              strokeWidth={NH_STROKE}
              strokeLinecap="round"
            />

            {/* Stem */}
            <line
              className="beamed-slash-stem"
              x1={sx}
              y1={stemStartY}
              x2={sx}
              y2={isBeamed ? beamOuterY(note.levels - 1) : beamY}
              stroke="currentColor"
              strokeWidth={STEM_THICKNESS}
            />

            {figure && !isBeamed && (
              <text className="slash-flag" x={sx} y={beamY} fontSize={32}
                fontFamily={`${musicFont}, Petaluma, Bravura, serif`} fill="currentColor">
                {/* SMuFL flag8thUp through flag32ndDown are adjacent up/down pairs. */}
                {beamFlag(note.levels, isUp)}
              </text>
            )}

            {/* Articulations — placed opposite to stems */}
            {note.articulation === "accent" && (
              <path
                className="beamed-slash-articulation beamed-slash-articulation--accent"
                d={`M${note.cx - 3},${isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET : nhY - ARTIC_OFFSET} L${note.cx},${isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET * 0.4 : nhY - ARTIC_OFFSET * 0.4} L${note.cx + 3},${isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET : nhY - ARTIC_OFFSET}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={STEM_THICKNESS}
              />
            )}
            {note.articulation === "staccato" && (
              <circle
                className="beamed-slash-articulation beamed-slash-articulation--staccato"
                cx={note.cx}
                cy={isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET : nhY - ARTIC_OFFSET}
                r={1.3}
                fill="currentColor"
              />
            )}
            {note.articulation === "marcato" && (
              <path
                className="beamed-slash-articulation beamed-slash-articulation--marcato"
                d={`M${note.cx - 2.5},${marcatoY} L${note.cx},${marcatoPeak} L${note.cx + 2.5},${marcatoY}`}
                strokeLinejoin={note.marcatoY === undefined ? undefined : "round"}
                fill="none"
                stroke="currentColor"
                strokeWidth={STEM_THICKNESS}
              />
            )}
            {note.articulation === "legato" && (
              <line
                className="beamed-slash-articulation beamed-slash-articulation--legato"
                x1={note.cx - 3}
                y1={isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET : nhY - ARTIC_OFFSET}
                x2={note.cx + 3}
                y2={isUp ? NH_HEIGHT / 2 + ARTIC_OFFSET : nhY - ARTIC_OFFSET}
                stroke="currentColor"
                strokeWidth={STEM_THICKNESS}
              />
            )}
          </g>
        )
      })}

      {/* Beam polygons */}
      {beams.map(({ x1, x2, level }) => {
        const innerY = beamInnerY(level)
        const outerY = beamOuterY(level)

        return (
          <polygon
            key={`${level}-${x1}`}
            className={`beamed-slash-beam beamed-slash-beam--level-${level + 1}`}
            points={`${x1},${innerY} ${x2},${innerY} ${x2},${outerY} ${x1},${outerY}`}
            fill="currentColor"
          />
        )
      })}

      {/* Triplet number */}
      {!figure && (division === "eighthTriplet" || division === "sixteenthTriplet" || division === "quarterTriplet") && (
        <text
          className="beamed-slash-triplet-number"
          x={width / 2}
          y={isUp ? beamY - levels * BEAM_PITCH - 4 : beamY + levels * BEAM_PITCH + 12}
          textAnchor="middle"
          fontSize={10}
          fontWeight={600}
          fill="currentColor"
        >
          {division === "sixteenthTriplet" ? "6" : "3"}
        </text>
      )}
    </g>
  )
}
