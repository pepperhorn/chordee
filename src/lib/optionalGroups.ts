import type { BeatSlot, Measure, Section } from "./schema"

export interface OptionalOnset {
  measure: Measure
  beatIndex: number
  slotIndex: number
  slot: BeatSlot
  optional: NonNullable<BeatSlot["optional"]>
}

function sectionSlots(section: Section) {
  return section.measures.flatMap((measure) => measure.beats.flatMap((beat, beatIndex) =>
    beat.slots.map((slot, slotIndex) => ({ measure, beatIndex, slotIndex, slot }))))
}

export function optionalGroups(section: Section) {
  const groups = new Map<string, OptionalOnset[]>()
  for (const onset of sectionSlots(section)) {
    const { optional } = onset.slot
    if (!optional) continue
    const item = { ...onset, optional }
    const group = groups.get(optional.groupId)
    if (group) group.push(item)
    else groups.set(optional.groupId, [item])
  }
  return groups
}

export function optionalGroupEndpoints(section: Section) {
  const endpoints = new Map<BeatSlot, { first: boolean; last: boolean }>()
  for (const group of optionalGroups(section).values()) {
    group.forEach(({ slot }, index) => {
      endpoints.set(slot, { first: index === 0, last: index === group.length - 1 })
    })
  }
  return endpoints
}

export function validOptionalGroups(section: Section): boolean {
  const seen = new Set<string>()
  let current: string | undefined
  for (const { slot } of sectionSlots(section)) {
    const id = slot.optional?.groupId
    if (id === undefined || id === current) continue
    if (seen.has(id)) return false
    seen.add(id)
    current = id
  }
  return true
}

export function optionalEditContext(section: Section, slotId: string) {
  let previous: BeatSlot["optional"]
  const slots = sectionSlots(section)
  for (const [index, { slot }] of slots.entries()) {
    if (slot.id === slotId) {
      const next = slots.slice(index + 1).find((item) => item.slot.optional)?.slot.optional
      return {
        slot,
        previous,
        insideGroup: previous !== undefined && previous.groupId === next?.groupId,
        canEnd: !!slot.optional && slot.optional.groupId === next?.groupId,
      }
    }
    if (slot.optional) previous = slot.optional
  }
}

export function optionalAfterEndpoint(section: Section, slot: BeatSlot) {
  if (!slot.optional) return []
  const group = optionalGroups(section).get(slot.optional.groupId) ?? []
  const index = group.findIndex((onset) => onset.slot === slot)
  return index < 0 ? [] : group.slice(index + 1)
}

export function optionalPastMeter(measures: Measure[], beats: number) {
  return measures.flatMap((measure) =>
    measure.beats.slice(beats).flatMap((beat) => beat.slots.filter((slot) => slot.optional)))
}
