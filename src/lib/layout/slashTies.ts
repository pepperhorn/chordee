import type { LayoutBar, LayoutLine, TieAnchor } from "./types"

export function connectSlashTies(lines: LayoutLine[]) {
  let pending: { line: LayoutLine; bar: LayoutBar; anchor: TieAnchor } | undefined
  for (const line of lines) {
    for (const bar of line.elements) {
      if (bar.type !== "bar") continue
      if (bar.wholeRest || bar.beats.length === 0) {
        pending = undefined
        continue
      }
      for (const beat of bar.beats) {
        if (beat.slots.length === 0) pending = undefined
        for (const { slash, anchor } of beatAnchors(bar, beat)) {
          if (pending && slash && anchor) {
            const { line: origin, bar: originBar, anchor: from } = pending
            const ties = (line.ties ??= [])
            if (line === origin) {
              ties.push({ kind: "connected", from, to: anchor })
            } else {
              (origin.ties ??= []).push({ kind: "out", from, to: originBar.x + originBar.width - 2 })
              ties.push({ kind: "in", from: bar.x + 2, to: anchor })
            }
            slash.tiedFromPrevious = true
          }
          pending = anchor && slash?.tied ? { line, bar, anchor } : undefined
        }
      }
    }
  }
}

function* beatAnchors(bar: LayoutBar, beat: LayoutBar["beats"][number]) {
  const mixed = beat.slots.some(({ slash }) => slash?.rhythm?.duration || slash?.rhythm?.covered)
  for (const slot of beat.slots) {
    const slash = slot.slash
    if (slash?.rhythm?.covered) continue
    const legacy = beat.division === "half" || beat.division === "whole"
    const division = slash?.rhythm?.duration ?? (legacy ? "quarter" : beat.division)
    const singleUnrenderedBeam = slash?.compactX === undefined && !mixed && beat.slots.length === 1 && isBeamedDivision(division)
    const anchor = slash && !slash.rest && !singleUnrenderedBeam
      ? { x: bar.x + beat.x + (slash.compactX ?? (slot.x + slot.width / 2)), division }
      : undefined
    yield { slash, anchor }
  }
}

function isBeamedDivision(division: string) {
  return division.startsWith("eighth") || division.startsWith("sixteenth") || division === "thirtySecond"
}
