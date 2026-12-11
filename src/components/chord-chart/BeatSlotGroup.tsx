import { memo } from "react"
import type { LayoutBeat } from "@/lib/layout/types"
import { Slash } from "./Slash"
import { SlashRest } from "./SlashRest"
import { PLAIN_SLASH_WIDTH } from "@/lib/layout/rhythmGlyphs"
import { BeamedSlashGroup, beamLevels, type FigureNote } from "./BeamedSlashGroup"
import { ChordSymbol } from "./ChordSymbol"
import { useChartStore } from "@/lib/store"
import { useFontConfigField, useEffectiveScale } from "@/lib/fontConfigContext"
import { getStaveMetrics } from "@/lib/layout/constants"

function mixedFigures(beat: LayoutBeat) {
  const figures: { notes: FigureNote[]; direction: "up" | "down" }[] = []
  for (const [index, slot] of beat.slots.entries()) {
    const slash = slot.slash
    if (!slash || slash.rhythm?.covered) continue
    const duration = slash.rhythm?.duration
    const levels = beamLevels(duration ?? beat.division)
    if (!levels) continue
    const note = {
      index, cx: slot.x + slot.width / 2, levels,
      isRest: slash.rest, articulation: slash.articulation,
    }
    const figure = figures.at(-1)
    const prev = figure?.notes.at(-1)
    const time = prev && beat.slots[prev.index].slash?.rhythm
    if (figure && prev && time && !prev.isRest && !note.isRest &&
      figure.direction === slash.stemDirection && (index - prev.index) * time.step === time.ticks) {
      figure.notes.push(note)
    } else {
      figures.push({ notes: [note], direction: slash.stemDirection })
    }
  }
  return figures
}

interface BeatSlotGroupProps {
  beat: LayoutBeat
  barX: number
  lineY: number
  sectionId: string
  measureId: string
  showSlashes: boolean
  showDynamics: boolean
  showLyrics: boolean
}

function BeatSlotGroupImpl({
  beat,
  barX,
  lineY,
  sectionId,
  measureId,
  showSlashes,
  showDynamics,
  showLyrics,
}: BeatSlotGroupProps) {
  const selection = useChartStore((s) => s.ui.selection)
  const editMode = useChartStore((s) => s.ui.editMode)
  const setSelection = useChartStore((s) => s.setSelection)
  const lyricFont = useFontConfigField("lyric")
  const lyricColor = useFontConfigField("lyricColor")
  const dynamicFont = useFontConfigField("dynamic")
  const dynamicColor = useFontConfigField("dynamicColor")
  const isMobile = typeof window !== "undefined" && window.innerWidth < 768
  const isBeatSelected = selection?.beatId === beat.beatId
  const isBeamed = beamLevels(beat.division) > 0
  const hasMixedRhythm = beat.slots.some(({ slash }) => slash?.rhythm?.duration || slash?.rhythm?.covered)
  const chordScale = useEffectiveScale("chordSize")
  const lyricScale = useEffectiveScale("lyricSize")
  const dynamicScale = useEffectiveScale("dynamicSize")

  // Vertical positions all derive from chord scale via a single helper
  // (see lib/layout/constants.ts → getStaveMetrics) so BarGroup and
  // BeatSlotGroup can never drift apart on stave geometry.
  const { chordBaseline, slashY, beamedY } = getStaveMetrics(chordScale)
  const lyric = beat.lyric
  const lyricWrap = lyric?.wrap
  const extraLyricHeight = lyricWrap ? Math.max(0, lyricWrap.lines.length - 1) * lyricWrap.lineHeight : 0

  return (
    <g
      className={`beat-group beat-group--${beat.division} beat-group--${editMode} ${isBeatSelected ? "beat-group--selected" : ""}`}
      data-beat-id={beat.beatId}
      data-division={beat.division}
      data-edit-mode={editMode}
      transform={`translate(${beat.x}, 0)`}
    >
      {/* Rhythm mode: full-beat click target + selection highlight */}
      {editMode === "rhythm" && (
        <rect
          className="beat-click-target"
          x={0}
          y={-14}
          width={beat.width}
          height={72}
          fill={isBeatSelected ? "hsl(var(--chart-primary))" : "transparent"}
          opacity={isBeatSelected ? 0.08 : 0}
          rx={2}
          style={{ cursor: "pointer" }}
          onClick={() =>
            setSelection({
              type: "slot",
              sectionId,
              measureId,
              beatId: beat.beatId,
              slotId: beat.slots[0]?.slotId ?? "",
            })
          }
        />
      )}

      {beat.slots.map((slot) => {
        const isSlotSelected = selection?.slotId === slot.slotId
        const hasChord = !!slot.chord
        const chordTransform = beat.chordScaleX
          ? `translate(${slot.width / 2 * (1 - beat.chordScaleX)}, 0) scale(${beat.chordScaleX}, 1)` : undefined
        const duration = slot.slash?.rhythm?.duration
        const covered = slot.slash?.rhythm?.covered
        const slotIsBeamed = duration ? beamLevels(duration) > 0 : isBeamed
        const fullStem = duration === "half" || duration === "quarter" ||
          (beat.division === "quarter" && !!slot.slash?.tiedFromPrevious)

        return (
          <g
            key={slot.slotId}
            className={`slot-group ${isSlotSelected ? "slot-group--selected" : ""} ${hasChord ? "slot-group--has-chord" : ""}`}
            data-slot-id={slot.slotId}
            data-slash-duration={duration}
            data-held={covered || undefined}
            transform={`translate(${slot.x}, 0)`}
            onClick={() =>
              setSelection({
                type: "slot",
                sectionId,
                measureId,
                beatId: beat.beatId,
                slotId: slot.slotId,
              })
            }
            style={{ cursor: "pointer" }}
          >
            {/* Invisible hit-area covering the full slot column so the user
                can click anywhere in the chord/slash region rather than
                hitting the slash glyph exactly. */}
            <rect
              className="slot-hit-area"
              x={-2}
              y={-12}
              width={slot.width + 4}
              height={70}
              fill="transparent"
              pointerEvents="all"
            />

            {/* Slot selection highlight (chord mode = slot, rhythm mode = beat-level above) */}
            {isSlotSelected && editMode === "chord" && (
              <rect
                className="slot-selection-highlight"
                x={0}
                y={-2}
                width={slot.width}
                height={58}
                fill="hsl(var(--chart-primary))"
                opacity={0.1}
                rx={2}
              />
            )}
            {isSlotSelected && editMode === "rhythm" && (
              <rect
                className="slot-selection-highlight slot-selection-highlight--rhythm"
                x={0}
                y={20}
                width={slot.width}
                height={36}
                fill="hsl(var(--chart-primary))"
                opacity={0.06}
                rx={2}
              />
            )}

            {/* Chord symbol — hidden when inline input is active on this slot (desktop only) */}
            {slot.chord && !(isSlotSelected && editMode === "chord" && !isMobile) && (
              <ChordSymbol
                text={slot.chord.displayText}
                x={slot.width / 2}
                y={chordBaseline}
                centered
                transform={chordTransform}
              />
            )}

            {/* Nashville number — primary (replaces chord row) or secondary (above chord). */}
            {slot.nashville && (
              <text
                className={`nashville-number nashville-number--${slot.nashville.primary ? "primary" : "secondary"}`}
                x={slot.width / 2}
                y={slot.nashville.primary ? chordBaseline : chordBaseline + slot.nashville.y}
                transform={chordTransform}
                textAnchor="middle"
                dominantBaseline="alphabetic"
                fontFamily="Poppins, sans-serif"
                fontWeight={slot.nashville.primary ? 600 : 500}
                fontSize={slot.nashville.primary ? 22 * chordScale : 14}
                fill={slot.nashville.primary ? "#000" : "rgba(100, 116, 139, 0.85)"}
              >
                {slot.nashville.text}
              </text>
            )}

            {showSlashes && !slotIsBeamed && !covered && slot.slash && !slot.slash.rest && (
              <Slash
                x={(slot.width - PLAIN_SLASH_WIDTH) / 2}
                y={slashY}
                width={PLAIN_SLASH_WIDTH}
                height={12}
                articulation={slot.slash.articulation}
                duration={duration}
                stem={duration !== "whole" && (fullStem || slot.slash.stem)}
                fullStem={fullStem}
                stemDirection={slot.slash.stemDirection}
              />
            )}

            {!slotIsBeamed && !covered && slot.slash?.rest && (
              <SlashRest x={slot.width / 2} y={beamedY}
                glyph={duration === "half" ? "restHalf" : duration === "whole" ? "restWhole" : "restQuarter"} />
            )}
          </g>
        )
      })}

      {/* Beamed slash group for eighth/sixteenth/triplet divisions */}
      {showSlashes && !hasMixedRhythm && isBeamed && (
        <BeamedSlashGroup
          slotCount={beat.slots.length}
          division={beat.division}
          width={beat.width}
          x={0}
          y={beamedY}
          articulations={beat.slots.map((s) => s.slash?.articulation ?? "none")}
          rests={beat.slots.map((s) => s.slash?.rest ?? false)}
          stemDirection={beat.slots[0]?.slash?.stemDirection ?? "up"}
        />
      )}
      {showSlashes && hasMixedRhythm && mixedFigures(beat).map(({ notes, direction }) => (
        <BeamedSlashGroup
          key={notes[0].index}
          slotCount={beat.slots.length}
          division={beat.division}
          width={beat.width}
          x={0}
          y={beamedY}
          stemDirection={direction}
          figure={notes}
        />
      ))}

      {/* Lyric — rendered first (above dynamics) */}
      {showLyrics && lyric && (
        <text
          className="beat-lyric-text"
          x={4}
          y={lyric.y}
          fontSize={Math.round(13 * lyricScale)}
          fontFamily={`${lyricFont}, sans-serif`}
          fill={lyricColor ?? "currentColor"}
          opacity={0.8}
          style={lyricWrap ? { whiteSpace: "pre" } : undefined}
        >
          {lyricWrap ? lyricWrap.lines.map((text, i) => (
            <tspan key={i} x={4} y={lyric.y + i * lyricWrap.lineHeight}>{text}</tspan>
          )) : lyric.text}
        </text>
      )}

      {/* Dynamic marking — below lyrics, left-aligned at -5px */}
      {showDynamics && beat.dynamic && (
        <text
          className="beat-dynamic-mark"
          data-dynamic={beat.dynamic}
          x={-5}
          y={lyric && showLyrics ? lyric.y + extraLyricHeight + Math.round(16 * lyricScale) : slashY + 28}
          fontSize={Math.round(12 * dynamicScale)}
          fontStyle="italic"
          fontFamily={`${dynamicFont}, serif`}
          fill={dynamicColor ?? "currentColor"}
          opacity={0.7}
        >
          {beat.dynamic}
        </text>
      )}
    </g>
  )
}

export const BeatSlotGroup = memo(BeatSlotGroupImpl)
