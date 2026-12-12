import type { ChordInk } from "../chordCompact"

type PositionedInk = ChordInk & { x: number; y: number }

const BASELINE_SHIFT = 0.18

export const slashFontSize = (size: number) => size * 83 / 100
export const bassFontSize = (size: number) => size * 68 / 100

export function splitSlashChord(text: string) {
  // A trailing pitch is a bass. The slash in a 6/9 and a leading bass walk stay inline.
  const match = /^(?!\/)(.+)\/([A-G][#b♭♮♯]?)$/.exec(text)
  if (match) return { upper: match[1], bass: match[2] }
}

export function stackSlashRuns<Run extends PositionedInk>(upper: Run[], slash: Run, bass: Run[], size: number): Run[] {
  const shift = size * BASELINE_SHIFT
  const raised = upper.map((run) => ({ ...run, y: run.y - shift }))
  const lowered = bass.map((run) => ({ ...run, y: run.y + shift }))
  const upperRight = Math.max(...raised.map(({ x, right }) => x + right))
  const bassLeft = Math.min(...lowered.map(({ x, left }) => x + left))
  const slashWidth = slash.right - slash.left
  let bassOffset = upperRight - bassLeft - slashWidth / 2

  for (const high of raised) {
    for (const low of lowered) {
      if (high.y + high.descent <= low.y - low.ascent || low.y + low.descent <= high.y - high.ascent) continue
      bassOffset = Math.max(bassOffset, high.x + high.right - low.x - low.left + size * 0.01)
    }
  }

  return [
    ...raised,
    { ...slash, x: (upperRight + bassLeft + bassOffset - slash.left - slash.right) / 2 },
    ...lowered.map((run) => ({ ...run, x: run.x + bassOffset })),
  ]
}
