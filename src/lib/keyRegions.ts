import { getKeyAccidentals, getKeySignatureAccidentals, type KeySigAccidental } from "./keySignature"
import type { ChordChart, Clef, Measure } from "./schema"

export interface KeyRegion {
  key: string
  previousKey?: string
}

export function keyRegions(chart: ChordChart): Map<Measure, KeyRegion> {
  const regions = new Map<Measure, KeyRegion>()
  let key = chart.meta.key
  const chartSignature = getKeyAccidentals(key)
  let signature = chartSignature
  for (const section of chart.sections) {
    for (const measure of section.measures) {
      const next = measure.keySignature ?? key
      const nextSignature = next === key ? signature : getKeyAccidentals(next)
      const previousKey = nextSignature !== signature ? key : undefined
      key = next
      signature = nextSignature
      if (previousKey !== undefined || signature !== chartSignature) {
        regions.set(measure, { key, previousKey })
      }
    }
  }
  return regions
}

type SignatureAccidental = KeySigAccidental | { type: "natural"; position: number }

export function signatureAccidentals(key: string, clef: Clef, previousKey?: string): SignatureAccidental[] {
  if (previousKey !== undefined && getKeyAccidentals(key) === 0) {
    return getKeySignatureAccidentals(previousKey, clef).map(({ position }) => ({
      type: "natural", position,
    }))
  }
  return getKeySignatureAccidentals(key, clef)
}
