import { getKeySignatureAccidentals, type KeySigAccidental } from "./keySignature"
import type { ChordChart, Clef, Measure } from "./schema"

export interface KeyRegion {
  key: string
  previousKey?: string
}

const normalizeKey = (key: string) => key.replace("♯", "#").replace("♭", "b")

export function keyRegions(chart: ChordChart): Map<Measure, KeyRegion> {
  const regions = new Map<Measure, KeyRegion>()
  let key = chart.meta.key
  for (const section of chart.sections) {
    for (const measure of section.measures) {
      const next = measure.keySignature ?? key
      const previousKey = next !== key && normalizeKey(next) !== normalizeKey(key) ? key : undefined
      if (previousKey !== undefined) key = next
      if (previousKey !== undefined || key !== chart.meta.key) {
        regions.set(measure, { key, previousKey })
      }
    }
  }
  return regions
}

type SignatureAccidental = KeySigAccidental | { type: "natural"; position: number }

export function signatureAccidentals(key: string, clef: Clef, previousKey?: string): SignatureAccidental[] {
  if (previousKey !== undefined && (key === "C" || key === "Am")) {
    return getKeySignatureAccidentals(previousKey, clef).map(({ position }) => ({
      type: "natural", position,
    }))
  }
  return getKeySignatureAccidentals(key, clef)
}
