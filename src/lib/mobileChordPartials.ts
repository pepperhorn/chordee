type Partials = { quality?: string; extensions?: string[] }

const NINTH_BASES = new Map([
  ["9", "dom7"], ["maj9", "maj7"], ["min9", "min7"], ["sus9", "sus4"],
])
const ALTERED_NINTHS = ["b9", "#9", "b9#9"]
const isAlteredNinth = (token: string) => ALTERED_NINTHS.includes(token)
const OMISSIONS = ["no3", "no5"]
const ADDS = ["add2", "add4", "add9", "add11", "add13"]
const FIFTHS = ["b5", "#5", "no5"]
const SIX_NINE_BASES_WITH_PARTIALS = [
  "dom7", "maj7", "min7", "dim7", "hdim7", "minmaj7", "aug7", "11", "13",
]

export const isAddQuality = (quality: string | undefined) => quality === "add2" || quality === "add9"

export function mobileExtensionPressed(extensions: string[], token: string) {
  return extensions.includes(token) ||
    ((token === "b9" || token === "#9") && extensions.includes("b9#9"))
}

export function mobileNinthToRestore(quality: string | undefined, extensions: string[]) {
  return quality && (NINTH_BASES.has(quality) || quality === "11" || quality === "13") &&
    extensions.some(isAlteredNinth) ? quality : null
}

export function changeMobileQuality({ quality, extensions }: Partials, next: string, restoreNinth = false): Partials | null {
  if (extensions?.includes("6/9")) {
    return next === "69" ? { quality, extensions: extensions.filter((token) => token !== "6/9") } : null
  }
  if (next === "69" && (extensions?.length ||
    (quality && (isAddQuality(quality) || NINTH_BASES.has(quality) || SIX_NINE_BASES_WITH_PARTIALS.includes(quality))))) {
    return null
  }

  if (quality === "add2") {
    if (next === "maj") return { quality, extensions }
    if (extensions?.some((token) => token !== "add2" && ADDS.includes(token))) return null
    extensions = ["add2", ...(extensions ?? []).filter((token) => token !== "add2")]
  }

  return {
    quality: next,
    extensions: restoreNinth || NINTH_BASES.has(next) ? extensions?.filter((token) => !isAlteredNinth(token)) : extensions,
  }
}

export function changeMobileExtension(
  { quality, extensions = [] }: Partials,
  token: string,
  variants: string[],
): Partials | null {
  const active = mobileExtensionPressed(extensions, token) || (isAddQuality(quality) && quality === token)
  if ((quality === "69" || extensions.includes("6/9")) && !active) return null

  if (ADDS.includes(token)) {
    const base = isAddQuality(quality) ? "maj" : quality
    if (active) return {
      quality: quality === token ? base : quality,
      extensions: extensions.filter((ext) => ext !== token),
    }
    const rest = extensions.filter((ext) => !ADDS.includes(ext))
    // The shared model has no add9 extension.
    if (token === "add9") {
      if ((base && base !== "maj") || extensions.some(isAlteredNinth)) return null
      return { quality: "add9", extensions: rest }
    }
    return { quality: base, extensions: [...rest, token] }
  }

  if (token === "b9" || token === "#9") {
    if (!active && (quality === "add9" || extensions.includes("add9"))) return null
    const other = token === "b9" ? "#9" : "b9"
    const rest = extensions.filter((ext) => !isAlteredNinth(ext))
    const hasOther = mobileExtensionPressed(extensions, other)
    if (active) return { quality, extensions: hasOther ? [...rest, other] : rest }
    return {
      quality: NINTH_BASES.get(quality ?? "") ?? quality,
      extensions: [...rest, hasOther ? "b9#9" : token],
    }
  }

  if (active) return { quality, extensions: extensions.filter((ext) => ext !== token) }

  const conflicts = OMISSIONS.includes(token) ? OMISSIONS : variants
  const fifths = FIFTHS.includes(token) ? FIFTHS : []
  return { quality, extensions: [...extensions.filter((ext) => !conflicts.includes(ext) && !fifths.includes(ext)), token] }
}

export function mobilePartialError({ quality, extensions = [] }: Partials): string | undefined {
  if (extensions.includes("6/9") || (quality === "69" && extensions.length)) return "Use 6/9 on its own."
  if (((quality && (NINTH_BASES.has(quality) || quality === "add9")) || extensions.includes("add9")) &&
    extensions.some(isAlteredNinth)) {
    return "Choose a natural or altered ninth."
  }
  if (extensions.filter((token) => OMISSIONS.includes(token)).length > 1) return "Use one omission."
  if (extensions.filter((token) => ADDS.includes(token)).length + Number(isAddQuality(quality)) > 1) return "Use one add."
  if (extensions.filter((token) => FIFTHS.includes(token)).length > 1) return "Use one fifth change."
}
