const FAMILIES = {
  maj: ["maj", "maj7", "maj9"],
  min: ["min", "min7", "min9"],
  sus: ["sus4", null, "sus9"],
  dim: ["dim", "dim7", null],
  dominant: [null, "dom7", "9"],
} as const

type Degree = 0 | 1 | 2

const FAMILY_KEYS = ["maj", "min", "sus", "dim"] as const
const BUILDER_KEYS = [...FAMILY_KEYS, "7", "9"] as const

function currentShape(quality: string | undefined) {
  if (!quality) return null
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
  return BUILDER_KEYS.map((key) => {
    let next: string | null
    let pressed: boolean
    if (key === "7" || key === "9") {
      pressed = key === "7"
        ? degree === 1 || (degree === 2 && family !== "sus")
        : degree === 2
      let target: Degree
      if (key === "7") target = pressed ? 0 : 1
      else if (!pressed) target = 2
      else target = family === "sus" ? 0 : 1
      // An ordinary major triad has no explicit seventh family.
      const targetFamily = baseQuality === "maj" ? "dominant" : family
      next = baseQuality && !current ? null : FAMILIES[targetFamily][target] ?? (target === 0 ? "maj" : null)
    } else {
      pressed = current?.family === key
      const targetFamily = pressed && degree > 0 && (key === "maj" || key === "min") ? "dominant" : key
      next = FAMILIES[targetFamily][degree]
    }
    return { key, pressed, next }
  })
}
