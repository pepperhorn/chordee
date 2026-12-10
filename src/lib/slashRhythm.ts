import type { BeatSlot, ChordChart, Measure, Section, SlashDuration, TimeSignature } from "./schema"

// Divisible by every supported meter denominator × subdivision count.
const WHOLE = 384
const DURATION_TICKS: Record<SlashDuration, number> = {
  quarter: WHOLE / 4,
  eighth: WHOLE / 8,
  sixteenth: WHOLE / 16,
}

export function measureMeter(section: Section, measure: Measure): TimeSignature {
  let meter = section.timeSignature
  for (const bar of section.measures) {
    meter = bar.timeSignature ?? meter
    if (bar === measure) break
  }
  return meter
}

export function hasAuthoredDuration(measure: Measure) {
  return measure.beats.some((beat) => beat.slots.some((slot) => slot.slash.duration !== undefined))
}

export function hasExplicitSlotContent(slot: BeatSlot, allowRest = false) {
  const { chord, nashvilleChord, noChord, slash } = slot
  return !!(chord || nashvilleChord || noChord || slash.duration || (slash.rest && !allowRest) ||
    slash.tied || slash.articulation !== "none")
}

export function measureRhythm(measure: Measure, meter: TimeSignature) {
  const beatTicks = WHOLE / meter.beatUnit
  const end = Math.min(measure.beats.length, meter.beats) * beatTicks
  const slots = measure.beats.flatMap((beat, bi) => beat.slots.map((slot, si) => {
    const step = beatTicks / beat.slots.length
    return { slot, start: bi * beatTicks + si * step, step }
  }))

  const tripletBeats = measure.beats.flatMap((beat, index) =>
    beat.division.endsWith("Triplet") ? [index * beatTicks] : [])

  function canSet(id: string, duration: SlashDuration) {
    const target = slots.find(({ slot }) => slot.id === id)
    if (measure.wholeRest || !target || target.slot.slash.rest || target.slot.slash.tied) return false
    const stop = target.start + DURATION_TICKS[duration]
    // Mixed tuplets need their own engraving. A full hold can replace an
    // entire otherwise-empty triplet beat without leaving a partial group.
    if (tripletBeats.some((start) => target.start < start + beatTicks && stop > start &&
      (target.start >= start || stop < start + beatTicks))) return false
    return stop <= end && !slots.some(({ slot, start }) => {
      if (start < target.start) {
        return slot.slash.duration !== undefined && start + DURATION_TICKS[slot.slash.duration] > target.start
      }
      return start > target.start && start < stop && hasExplicitSlotContent(slot)
    })
  }

  const spans = slots.flatMap(({ slot, start }) => {
    const { duration } = slot.slash
    return duration ? [{ id: slot.id, start, stop: start + DURATION_TICKS[duration], valid: canSet(slot.id, duration) }] : []
  })
  const active = spans.filter((span) => span.valid)

  return {
    canSet,
    invalid: spans.filter((span) => !span.valid).map((span) => span.id),
    slots: new Map(slots.map(({ slot, start, step }) => {
      const ownSpan = active.find((span) => span.id === slot.id)
      return [slot.id, {
        duration: ownSpan ? slot.slash.duration : undefined,
        covered: active.some((span) => span.start < start && start < span.stop),
        ticks: ownSpan ? ownSpan.stop - start : step,
        step,
      }]
    })),
  }
}

export function invalidSlashDurations(chart: ChordChart) {
  const invalid = new Set<string>()
  for (const section of chart.sections) {
    let meter = section.timeSignature
    for (const measure of section.measures) {
      meter = measure.timeSignature ?? meter
      if (!hasAuthoredDuration(measure)) continue
      for (const id of measureRhythm(measure, meter).invalid) invalid.add(id)
    }
  }
  return invalid
}

export type EngravedDuration = SlashDuration | "half" | "whole"
export interface EngravedRhythm {
  duration?: EngravedDuration
  covered: boolean
  ticks: number
  step: number
}

export function engravingRhythm(measure: Measure, meter: TimeSignature) {
  const authored = hasAuthoredDuration(measure)
  if (!authored && !measure.beats.some(({ division }) => division === "half" || division === "whole")) return
  const slots = new Map<string, EngravedRhythm>(authored ? measureRhythm(measure, meter).slots : undefined)
  const step = WHOLE / meter.beatUnit
  const end = Math.min(measure.beats.length, meter.beats)
  for (let index = 0; index < end; index++) {
    const { division, slots: beatSlots } = measure.beats[index]
    const [slot] = beatSlots
    if (division !== "half" && division !== "whole") continue
    if (beatSlots.length !== 1 || slot.slash.duration || slots.get(slot.id)?.covered) continue

    const ticks = division === "half" ? WHOLE / 2 : WHOLE
    const stop = index + ticks / step
    if (stop > end) continue
    const continuations = measure.beats.slice(index + 1, stop)
    const allowRest = division === "half" && slot.slash.rest
    if (!continuations.every((beat) => beat.division === "quarter" && beat.slots.length === 1 &&
      isLegacyContinuation(beat.slots[0], allowRest))) continue

    slots.set(slot.id, { duration: division, covered: false, ticks, step })
    for (const { slots: [continuation] } of continuations) {
      slots.set(continuation.id, { covered: true, ticks: step, step })
    }
  }
  return slots
}

function isLegacyContinuation(slot: BeatSlot, allowRest: boolean) {
  // A legacy half rest may mark both beats. Only a bare rest flag qualifies.
  return !slot.slash.stem && slot.slash.stemDirection === "up" && !hasExplicitSlotContent(slot, allowRest)
}
