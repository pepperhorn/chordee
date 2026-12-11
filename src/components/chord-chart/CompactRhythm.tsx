import type { LayoutBar } from "@/lib/layout/types"
import { COMPACT_MARK_GAP, COMPACT_RHYTHM_SCALE, TUPLET_BRACKET_STROKE, TUPLET_FONT, type CompactTuplet } from "@/lib/layout/compactRhythm"
import { PLAIN_SLASH_WIDTH } from "@/lib/layout/rhythmGlyphs"
import { Slash } from "./Slash"
import { SlashRest } from "./SlashRest"
import { BeamedSlashGroup } from "./BeamedSlashGroup"

function displayArticulation(articulation: string) {
  return articulation === "tenuto" ? "legato" : articulation
}

function Tuplet({ mark, from, to }: { mark: CompactTuplet; from: number; to: number }) {
  const x = (from + to) / 2
  const gap = COMPACT_MARK_GAP + TUPLET_BRACKET_STROKE / 2
  const leftEnd = x + mark.numberLeft - gap
  const rightStart = x + mark.numberRight + gap
  const bracket = mark.bracket && from < leftEnd && rightStart < to ? mark.bracket : undefined
  return (
    <g>
      {bracket && (
        <g fill="none" stroke="currentColor" strokeWidth={TUPLET_BRACKET_STROKE}>
          <path className="tuplet-bracket-compact" d={`M${from},${bracket.hookY}V${bracket.y}H${leftEnd}`} />
          <path className="tuplet-bracket-compact" d={`M${rightStart},${bracket.y}H${to}V${bracket.hookY}`} />
        </g>
      )}
      <text className="triplet-compact" x={x} y={mark.y} textAnchor="middle"
        style={{ font: TUPLET_FONT }} fill="currentColor">{mark.label}</text>
    </g>
  )
}

export function CompactRhythm({ compact, wholeRest, width }: { compact: NonNullable<LayoutBar["compact"]>; wholeRest?: boolean; width: number }) {
  const { events, rhythmY, tuplets } = compact
  if (rhythmY === undefined) return null
  const figures = new Map<string, typeof events>()
  const tupletSpans = new Map<string, { from: number; to: number }>()
  const S = COMPACT_RHYTHM_SCALE
  for (const item of events) {
    const { figure, beat } = item.event
    if (figure) {
      const notes = figures.get(figure)
      if (notes) notes.push(item)
      else figures.set(figure, [item])
    }
    if (!beat.division.endsWith("Triplet")) continue
    const x = item.x / S
    const span = tupletSpans.get(beat.id)
    if (span) span.to = x
    else tupletSpans.set(beat.id, { from: x, to: x })
  }
  return (
    <g className="rhythm-lane-compact" transform={`translate(0,${rhythmY}) scale(${S})`} pointerEvents="none">
      {wholeRest && <rect className="bar-whole-rest" x={width / (2 * S) - 6} y={-5} width={12} height={4} fill="currentColor" />}
      {events.map(({ event, x }) => {
        if (event.figure) return null
        const center = x / S
        return (
          <g className="rhythm-event-compact" data-slot-id={event.slot.id} data-stem={event.stem} key={event.slot.id}>
            {event.restGlyph
              ? <SlashRest x={center} y={0} glyph={event.restGlyph} />
              : <Slash x={center - PLAIN_SLASH_WIDTH / 2} y={-6} width={PLAIN_SLASH_WIDTH} height={12}
                  duration={event.duration} stem={event.stem} fullStem={event.fullStem}
                  compactMarcatoY={event.ink.marcatoY === undefined ? undefined : event.ink.marcatoY + 6}
                  stemDirection={event.slot.slash.stemDirection} articulation={displayArticulation(event.slot.slash.articulation)} />}
          </g>
        )
      })}
      {[...figures].map(([key, figure]) => {
        const { beat, slot } = figure[0].event
        return (
          <g className="rhythm-figure-compact" key={key}>
            <BeamedSlashGroup x={0} y={0} slotCount={figure.length} width={0} division={beat.division}
              stemDirection={slot.slash.stemDirection}
              figure={figure.map(({ event, x }, index) => ({
                index, cx: x / S, isRest: false, articulation: displayArticulation(event.slot.slash.articulation), levels: event.levels, marcatoY: event.ink.marcatoY,
              }))} />
          </g>
        )
      })}
      {tuplets.map((mark) => {
        const span = tupletSpans.get(mark.beatId)
        return span && <Tuplet key={mark.beatId} mark={mark} {...span} />
      })}
    </g>
  )
}
