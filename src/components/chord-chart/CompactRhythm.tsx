import type { LayoutBar } from "@/lib/layout/types"
import { COMPACT_RHYTHM_SCALE } from "@/lib/layout/compactRhythm"
import { PLAIN_SLASH_WIDTH } from "@/lib/layout/rhythmGlyphs"
import { Slash } from "./Slash"
import { SlashRest } from "./SlashRest"
import { BeamedSlashGroup } from "./BeamedSlashGroup"

function displayArticulation(articulation: string) {
  return articulation === "tenuto" ? "legato" : articulation
}

export function CompactRhythm({ compact, wholeRest, width }: { compact: NonNullable<LayoutBar["compact"]>; wholeRest?: boolean; width: number }) {
  const { events, rhythmY } = compact
  if (rhythmY === undefined) return null
  const figures = new Map<string, typeof events>()
  const triplets = new Map<string, { left: number; right: number; label: string }>()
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
    const triplet = triplets.get(beat.id)
    if (triplet) triplet.right = x
    else triplets.set(beat.id, { left: x, right: x, label: beat.division === "sixteenthTriplet" ? "6" : "3" })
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
                index, cx: x / S, isRest: false, articulation: displayArticulation(event.slot.slash.articulation), levels: event.levels,
              }))} />
          </g>
        )
      })}
      {[...triplets].map(([id, { left, right, label }]) => (
        <text key={id} className="triplet-compact" x={(left + right) / 2} y={24}
          textAnchor="middle" fontSize={10} fill="currentColor">{label}</text>
      ))}
    </g>
  )
}
