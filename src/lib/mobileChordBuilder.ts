const FAMILIES = {
  maj: ["maj", "maj7", "maj9"],
  min: ["min", "min7", "min9"],
  sus: ["sus4", "7sus", "9sus"],
  dim: ["dim", "dim7", null],
  dominant: [null, "dom7", "9"],
} as const

type Degree = 0 | 1 | 2

const FAMILY_KEYS = ["maj", "min", "sus", "dim"] as const
const BUILDER_KEYS = [...FAMILY_KEYS, "7", "9"] as const

function currentShape(quality: string | undefined) {
  if (!quality) return null
  if (quality === "sus9") return { family: "sus", degree: 2 } as const
  for (const family of [...FAMILY_KEYS, "dominant"] as const) {
    for (const degree of [0, 1, 2] as const) {
      if (FAMILIES[family][degree] === quality) return { family, degree }
    }
  }
  return null
}

export function isBuilderQuality(quality: string) {
  return !!currentShape(quality)
}

export function mobileChordBuilder(quality: string | undefined) {
  const baseQuality = quality === "add2" ? "maj" : quality
  const current = currentShape(baseQuality)
  const family = current?.family ?? "dominant"
  const degree = current?.degree ?? 0
  const legacySus = baseQuality === "sus9"
  return BUILDER_KEYS.map((key) => {
    let next: string | null
    let pressed: boolean
    if (key === "7" || key === "9") {
      pressed = key === "7" ? degree > 0 && !legacySus : degree === 2
      let target: Degree
      if (legacySus) target = key === "7" ? 2 : 0
      else if (key === "7") target = pressed ? 0 : 1
      else target = pressed ? 1 : 2
      // An ordinary major triad has no explicit seventh family.
      const targetFamily = baseQuality === "maj" ? "dominant" : family
      next = baseQuality && !current ? null : FAMILIES[targetFamily][target] ?? (target === 0 ? "maj" : null)
    } else {
      pressed = current?.family === key
      const targetFamily = pressed && degree > 0 && (key === "maj" || key === "min") ? "dominant" : key
      next = legacySus && key === "sus" ? "sus9" : FAMILIES[targetFamily][degree]
    }
    return { key, pressed, next }
  })
}
