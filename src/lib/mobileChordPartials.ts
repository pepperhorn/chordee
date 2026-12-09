import { isLegacyAugmentedTriad } from "./utils"

type Partials = { quality?: string; extensions?: string[] }

const NINTH_BASES = new Map([
  ["9", "dom7"], ["maj9", "maj7"], ["min9", "min7"], ["9sus", "7sus"], ["sus9", "sus4"],
])
const ALTERED_NINTHS = ["b9", "#9", "b9#9"]
const isAlteredNinth = (token: string) => ALTERED_NINTHS.includes(token)
const ELEVENTH = { natural: "11", added: "add11", altered: ["b11", "#11"], name: "eleventh" }
const THIRTEENTH = { natural: "13", added: "add13", altered: ["b13", "#13"], name: "thirteenth" }
const UPPER_DEGREES = [ELEVENTH, THIRTEENTH]
const UPPER_FAMILIES = [
  ["dom7", "9", "11", "13"],
  ["min7", "min9", "min11", "min13"],
  ["maj7", "maj9", "maj11", "maj13"],
  ["7sus", "9sus", "11sus", "13sus"],
] as const
const upperFamily = (quality: string | undefined) =>
  UPPER_FAMILIES.find((family) => family.some((member) => member === quality))

export function mobileUpperDegree(quality: string | undefined) {
  const family = upperFamily(quality)
  if (!family) return
  if (quality === family[2]) return "11"
  if (quality === family[3]) return "13"
}

const hasUpperDegree = ({ quality, extensions }: Partials, degree: typeof UPPER_DEGREES[number]) =>
  mobileUpperDegree(quality) === degree.natural ||
  extensions?.some((token) => token === degree.added || degree.altered.includes(token))

const hasStructuralNinth = (quality: string | undefined) => {
  const family = upperFamily(quality)
  return family && quality !== family[0]
}
const hasWrittenUpper = (partials: Partials) => {
  const { quality, extensions } = partials
  return hasStructuralNinth(quality) || quality === "add9" || quality === "sus9" ||
    extensions?.some(isAlteredNinth) ||
    UPPER_DEGREES.some((degree) => hasUpperDegree(partials, degree))
}
const OMISSIONS = ["no3", "no5"]
const ADDS = ["add2", "add4", "add9", "add11", "add13"]
const ALTERED_FIFTHS = ["b5", "#5"]
const ALTERED_FIFTH_QUALITIES = ["dim", "dim7", "hdim7", "aug", "aug7"]
const FIFTHS = [...ALTERED_FIFTHS, "no5"]
const SIX_NINE_BASES_WITH_PARTIALS = ["sus9", "dim7", "hdim7", "minmaj7", "aug7"]

export const isAddQuality = (quality: string | undefined) => quality === "add2" || quality === "add9"

export function mobileExtensionPressed(extensions: string[], token: string) {
  return extensions.includes(token) ||
    ((token === "b9" || token === "#9") && extensions.includes("b9#9"))
}

export function mobileNinthToRestore(quality: string | undefined, extensions: string[]) {
  return quality && (NINTH_BASES.has(quality) || mobileUpperDegree(quality)) &&
    extensions.some(isAlteredNinth) ? quality : null
}

export function changeMobileQuality({ quality, extensions }: Partials, next: string, restoreNinth = false): Partials | null {
  if (extensions?.includes("6/9")) {
    return next === "69" ? { quality, extensions: extensions.filter((token) => token !== "6/9") } : null
  }
  if (next === "69" && (extensions?.length ||
    (quality && (isAddQuality(quality) || upperFamily(quality) || SIX_NINE_BASES_WITH_PARTIALS.includes(quality))))) {
    return null
  }
  if (next === "aug" && isLegacyAugmentedTriad(quality, extensions)) return { quality, extensions }

  if (quality === "add2") {
    if (next === "maj") return { quality, extensions }
    if (extensions?.some((token) => token !== "add2" && ADDS.includes(token))) return null
    extensions = ["add2", ...(extensions ?? []).filter((token) => token !== "add2")]
  }

  const upper = UPPER_DEGREES.find((degree) => degree.natural === next)
  if (upper && !restoreNinth) {
    const family = upperFamily(quality)
    if (!family && quality && !["maj", "min", "add2", "add9", "sus4", "sus9"].includes(quality) &&
      UPPER_DEGREES.some((degree) => hasUpperDegree({ quality, extensions }, degree))) return null

    const targetFamily = family ?? (quality === "min" ? UPPER_FAMILIES[1] :
      quality === "sus4" || quality === "sus9" ? UPPER_FAMILIES[3] : UPPER_FAMILIES[0])
    next = targetFamily[upper === ELEVENTH ? 2 : 3]
    const restoring = extensions?.some((token) => token === upper.added || upper.altered.includes(token))
    if (restoring) {
      extensions = extensions?.filter((token) => token !== upper.added && !upper.altered.includes(token))
    }
    const previous = UPPER_DEGREES.find((degree) => degree !== upper && degree.natural === mobileUpperDegree(quality))
    if (previous && (restoring || upper === THIRTEENTH)) {
      // Keep the other written degree when promoting or restoring a natural.
      const rest = (extensions ?? []).filter((token) => token !== previous.added)
      if (rest.some((token) => ADDS.includes(token))) return null
      extensions = [...rest, previous.added]
    }
  }
  if (restoreNinth || NINTH_BASES.has(next)) {
    extensions = extensions?.filter((token) => !isAlteredNinth(token))
  }
  return { quality: next, extensions }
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
    const upper = UPPER_DEGREES.find((degree) => degree.added === token)
    if (upper && mobileUpperDegree(quality) === upper.natural) return null
    if (token === ELEVENTH.added && hasStructuralNinth(quality)) return null
    if (token === THIRTEENTH.added && hasUpperDegree({ quality, extensions }, ELEVENTH)) return null
    const rest = extensions.filter((ext) => !ADDS.includes(ext) && !upper?.altered.includes(ext))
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

  if (OMISSIONS.includes(token) && extensions.some((ext) => OMISSIONS.includes(ext))) return null
  if (token === "no5" && (extensions.some((ext) => ALTERED_FIFTHS.includes(ext)) ||
    ALTERED_FIFTH_QUALITIES.some((base) => base === quality))) return null
  if (ALTERED_FIFTHS.includes(token) && !hasWrittenUpper({ quality, extensions })) return null

  const upper = UPPER_DEGREES.find((degree) => degree.altered.includes(token))
  if (upper) {
    const family = upperFamily(quality)
    const base = family && mobileUpperDegree(quality) === upper.natural
      ? family[extensions.some(isAlteredNinth) ? 0 : 1] : quality
    const rest = extensions.filter((ext) => ext !== upper.added && !upper.altered.includes(ext))
    return { quality: base, extensions: [...rest, token] }
  }

  const fifths = FIFTHS.includes(token) ? FIFTHS : []
  return { quality, extensions: [...extensions.filter((ext) => !variants.includes(ext) && !fifths.includes(ext)), token] }
}

export function mobilePartialError({ quality, extensions = [] }: Partials): string | undefined {
  if (extensions.includes("6/9") || (quality === "69" && extensions.length)) return "Use 6/9 on its own."
  if (((quality && (NINTH_BASES.has(quality) || quality === "add9")) || extensions.includes("add9")) &&
    extensions.some(isAlteredNinth)) {
    return "Choose a natural or altered ninth."
  }
  for (const { natural, added, altered, name } of UPPER_DEGREES) {
    const count = altered.filter((token) => extensions.includes(token)).length
    if (count > 1 || (count && (mobileUpperDegree(quality) === natural || extensions.includes(added)))) {
      return `Choose a natural or altered ${name}.`
    }
  }
  if (extensions.filter((token) => OMISSIONS.includes(token)).length > 1) return "Use one omission."
  if (extensions.filter((token) => ADDS.includes(token)).length + Number(isAddQuality(quality)) > 1) return "Use one add."
  if (extensions.filter((token) => FIFTHS.includes(token)).length > 1) return "Use one fifth change."
}
