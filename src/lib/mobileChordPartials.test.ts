import { describe, expect, it } from "vitest"
import { resolveChordEntry } from "./chordParser"
import { changeMobileExtension, changeMobileQuality, mobileNinthToRestore, mobilePartialError } from "./mobileChordPartials"

const alter = (quality: string, token: "b9" | "#9", extensions = ["#11"]) =>
  changeMobileExtension({ quality, extensions }, token, ["b9", "#9", "b9#9"])
const tap = (quality: string | undefined, token: string, extensions?: string[]) =>
  changeMobileExtension({ quality, extensions }, token, [token])

describe("mobile chord partials", () => {
  it.each([
    ["9", "dom7"], ["maj9", "maj7"], ["min9", "min7"], ["sus9", "sus4"],
    ["9sus", "7sus"],
    ["11", "11"], ["13", "13"], ["min11", "min11"], ["min13", "min13"],
  ])("alters %s without adding an explicit natural ninth", (quality, base) => {
    expect(alter(quality, "#9")).toEqual({ quality: base, extensions: ["#11", "#9"] })
    expect(alter(base, "b9", ["#11", "#9"])).toEqual({ quality: base, extensions: ["#11", "b9#9"] })
    expect(alter(base, "#9", ["#11", "b9#9"])).toEqual({ quality: base, extensions: ["#11", "b9"] })
  })

  it.each(["9", "maj9", "min9", "sus9", "9sus", "11", "13", "min11", "min13"])("can select a natural ninth on %s again", (quality) => {
    const extensions = ["b9#9", "add4"]
    expect(mobileNinthToRestore(quality, extensions)).toBe(quality)
    expect(changeMobileQuality({ quality, extensions }, quality, true)).toEqual({ quality, extensions: ["add4"] })
  })

  it("allows a standalone 6/9 only without competing partials", () => {
    expect(changeMobileQuality({ quality: "maj" }, "69")).toMatchObject({ quality: "69" })
    expect(changeMobileQuality({ quality: "9" }, "69")).toBeNull()
    expect(changeMobileQuality({ quality: "7sus" }, "69")).toBeNull()
    expect(changeMobileQuality({ quality: "9sus" }, "69")).toBeNull()
    expect(changeMobileQuality({ quality: "maj", extensions: ["add4"] }, "69")).toBeNull()
    expect(changeMobileExtension({ quality: "69" }, "no3", ["no3"])).toBeNull()
    expect(changeMobileQuality({ quality: "69" }, "min")).toMatchObject({ quality: "min" })
    expect(changeMobileQuality({ quality: "9", extensions: ["6/9", "#11"] }, "69")).toEqual({
      quality: "9", extensions: ["#11"],
    })
  })

  it.each([["no3", "no5"], ["no5", "no3"]])("requires removing %s before adding %s", (active, other) => {
    expect(tap("dom7", other, [active, "add4"])).toBeNull()
    expect(tap("dom7", active, [active, "add4"])).toEqual({ quality: "dom7", extensions: ["add4"] })
    expect(tap("dom7", other, ["add4"])).toEqual({ quality: "dom7", extensions: ["add4", other] })
  })

  it.each(["b5", "#5"])("allows a written %s to be removed and never adds no5 alongside it", (token) => {
    expect(tap("maj", "no5", [token])).toBeNull()
    expect(tap("maj", token, [token])).toEqual({ quality: "maj", extensions: [] })
    expect(tap("9", "no5", [token])).toBeNull()
    expect(tap("9", token, ["no5", "#11"])).toEqual({ quality: "9", extensions: ["#11", token] })
  })

  it.each(["dim", "dim7", "hdim7", "aug", "aug7"])("keeps no5 unavailable over the named alteration in %s", (quality) => {
    expect(tap(quality, "no5")).toBeNull()
    expect(tap(quality, "no5", ["no5"])).toEqual({ quality, extensions: [] })
  })

  it.each([undefined, "maj", "min", "dom7", "maj7", "min7", "7sus"])("greys both fifth keys on %s without an upper degree", (quality) => {
    for (const fifth of ["b5", "#5"]) {
      expect(tap(quality, fifth)).toBeNull()
      expect(tap(quality, fifth, ["add4"])).toBeNull()
    }
  })

  it.each([
    { quality: "9" }, { quality: "min11" }, { quality: "13" }, { quality: "add9" },
    ...["b9", "#9", "b9#9", "add11", "b11", "#11", "add13", "b13", "#13"].map((token) => ({
      quality: "dom7", extensions: [token],
    })),
  ] as { quality: string; extensions?: string[] }[])("unlocks both fifth keys with written upper tones in %j", ({ quality, extensions = [] }) => {
    for (const fifth of ["b5", "#5"]) {
      expect(tap(quality, fifth, extensions)).toEqual({ quality, extensions: [...extensions, fifth] })
    }
  })

  it.each([
    ["9", "11", "11"], ["min9", "11", "min11"], ["maj9", "11", "maj11"], ["9sus", "11", "11sus"],
    ["min9", "13", "min13"], ["min7", "13", "min13"],
  ])("uses a structural %s → %s while retaining the family and unrelated extensions", (quality, token, target) => {
    const extensions = token === "13" ? ["#11", "add13", "no5"] : ["add11", "no5"]
    expect(tap(quality, `add${token}`, extensions.filter((ext) => !ext.startsWith("add")))).toBeNull()
    expect(changeMobileQuality({ quality, extensions }, token)).toEqual({
      quality: target, extensions: extensions.filter((ext) => !ext.startsWith("add")),
    })
  })

  it.each(["11", "min11", "maj11", "11sus"])("keeps the natural 11 of %s when promoting to 13", (quality) => {
    expect(tap(quality, "add13")).toBeNull()
    expect(changeMobileQuality({ quality, extensions: ["no5"] }, "13")?.extensions).toEqual(["no5", "add11"])
    expect(changeMobileQuality({ quality, extensions: ["add4"] }, "13")).toBeNull()
  })

  it("preserves useful single adds and lets a legacy redundant add be removed", () => {
    expect(tap("min", "add11")).toEqual({ quality: "min", extensions: ["add11"] })
    expect(tap("min", "add13")).toEqual({ quality: "min", extensions: ["add13"] })
    expect(tap("min9", "add13", ["b11"])).toBeNull()
    expect(tap("min9", "add13", ["add11"])).toBeNull()
    expect(tap("min13", "add13")).toBeNull()
    expect(tap("min9", "add13", ["#11", "add13"])).toEqual({ quality: "min9", extensions: ["#11"] })
    expect(tap("min13", "add13", ["add13"])).toEqual({ quality: "min13", extensions: [] })
    expect(changeMobileQuality({ quality: "min13", extensions: ["add13"] }, "13")).toEqual({
      quality: "min13", extensions: [],
    })
  })

  it("does not replace a named augmented fifth with a perfect fifth to promote an 11", () => {
    expect(tap("aug", "add13", ["#11"])).toBeNull()
    expect(changeMobileQuality({ quality: "aug", extensions: ["#11"] }, "13")).toBeNull()
  })

  it.each([
    { natural: "11", add: "add11", flat: "b11", sharp: "#11", unrelated: "#13" },
    { natural: "13", add: "add13", flat: "b13", sharp: "#13", unrelated: "#11" },
  ])("replaces only the conflicting $natural degree", ({ natural, add, flat, sharp, unrelated }) => {
    const variants = [flat, sharp]
    expect(changeMobileExtension({ quality: natural }, flat, variants)).toEqual({
      quality: "9", extensions: [flat],
    })
    const altered = changeMobileExtension({ quality: natural, extensions: ["#9", unrelated, add] }, flat, variants)
    expect(altered).toEqual({ quality: "dom7", extensions: ["#9", unrelated, flat] })
    expect(changeMobileExtension(altered!, sharp, variants)).toEqual({
      quality: "dom7", extensions: ["#9", unrelated, sharp],
    })
    expect(changeMobileQuality(altered!, natural)).toEqual({
      quality: natural, extensions: ["#9", unrelated],
    })
    expect(changeMobileExtension(altered!, add, [add])).toEqual(natural === "13" ? null : {
      quality: "dom7", extensions: ["#9", unrelated, add],
    })
    expect(changeMobileExtension({ quality: "min", extensions: [add, unrelated] }, sharp, variants)).toEqual({
      quality: "min", extensions: [unrelated, sharp],
    })
  })

  it("keeps the other natural upper degree when restoring an alteration", () => {
    expect(changeMobileQuality({ quality: "11", extensions: ["#9", "b13"] }, "13")).toEqual({
      quality: "13", extensions: ["#9", "add11"],
    })
    expect(changeMobileQuality({ quality: "13", extensions: ["#11"] }, "11")).toEqual({
      quality: "11", extensions: ["add13"],
    })
    expect(changeMobileQuality({ quality: "13", extensions: ["#11", "add4"] }, "11")).toBeNull()
  })

  it("does not repair an imported eleventh conflict while restoring the ninth", () => {
    expect(changeMobileQuality({ quality: "11", extensions: ["#9", "#11"] }, "11", true)).toEqual({
      quality: "11", extensions: ["#11"],
    })
  })

  it("replaces or toggles adds regardless of where they are stored", () => {
    expect(changeMobileExtension({ quality: "add2", extensions: ["#11"] }, "add9", ["add9"])).toEqual({
      quality: "add9", extensions: ["#11"],
    })
    expect(changeMobileExtension({ quality: "add9" }, "add9", ["add9"])).toEqual({
      quality: "maj", extensions: [],
    })
    expect(changeMobileExtension({ quality: "add9", extensions: ["#11"] }, "add4", ["add4"])).toEqual({
      quality: "maj", extensions: ["#11", "add4"],
    })
    expect(changeMobileExtension({ quality: "dom7", extensions: ["add11", "no3"] }, "add2", ["add2"])).toEqual({
      quality: "dom7", extensions: ["no3", "add2"],
    })
    expect(changeMobileExtension({ quality: "dom7", extensions: ["add2"] }, "add9", ["add9"])).toBeNull()
    expect(alter("add9", "b9")).toBeNull()
    expect(changeMobileExtension({ quality: "maj", extensions: ["#9"] }, "add9", ["add9"])).toBeNull()
  })

  it("stages keypad add2 and keeps it independent of the order of the quality tap", () => {
    const draft = changeMobileExtension({}, "add2", ["add2"])!
    expect(draft).toEqual({ quality: undefined, extensions: ["add2"] })

    const before = changeMobileExtension({ quality: "maj" }, "add2", ["add2"])!
    const after = changeMobileExtension({ quality: "min" }, "add2", ["add2"])
    expect(before).toEqual({ quality: "maj", extensions: ["add2"] })
    expect(after).toEqual({ quality: "min", extensions: ["add2"] })
    expect(changeMobileQuality(before, "min")).toEqual(after)
    expect(changeMobileQuality(draft, "min")).toEqual(after)
    expect(changeMobileQuality(before, "69")).toBeNull()
  })

  it("carries an imported add2 quality into compatible shapes without losing other extensions", () => {
    const imported = { quality: "add2", extensions: ["#11"] }
    expect(changeMobileQuality(imported, "maj")).toEqual(imported)
    expect(changeMobileQuality(imported, "dom7")).toEqual({ quality: "dom7", extensions: ["add2", "#11"] })
    expect(changeMobileQuality(imported, "9")).toEqual({ quality: "9", extensions: ["add2", "#11"] })
    expect(changeMobileQuality(imported, "69")).toBeNull()
    expect(changeMobileQuality({ quality: "add2", extensions: ["add4"] }, "min")).toBeNull()
  })

  it.each([
    ["F9#9", false, "Choose a natural or altered ninth."],
    ["4m9b9", true, "Choose a natural or altered ninth."],
    ["Fsus9#9", false, "Choose a natural or altered ninth."],
    ["F9sus#9", false, "Choose a natural or altered ninth."],
    ["57susb9", true, undefined],
    ["Fadd9#9", false, "Choose a natural or altered ninth."],
    ["F76/9", false, "Use 6/9 on its own."],
    ["F6/9add4", false, "Use 6/9 on its own."],
    ["F7no3no5", false, "Use one omission."],
    ["Fadd2add13", false, "Use one add."],
    ["F7add4add11", false, "Use one add."],
    ["F7b5no5", false, "Use one fifth change."],
    ["F11#11", false, "Choose a natural or altered eleventh."],
    ["Fm11#11", false, "Choose a natural or altered eleventh."],
    ["5m13b13", true, "Choose a natural or altered thirteenth."],
    ["F7add11b11", false, "Choose a natural or altered eleventh."],
    ["F7b11#11", false, "Choose a natural or altered eleventh."],
    ["513b13", true, "Choose a natural or altered thirteenth."],
    ["F7add13#13", false, "Choose a natural or altered thirteenth."],
    ["F7b13#13", false, "Choose a natural or altered thirteenth."],
    ["F7b9#9/A", false, undefined],
    ["Fsus4b9", false, undefined],
    ["F13#9no3add13", false, undefined],
    ["F13#9b11", false, undefined],
    ["Abm9#11add13/Eb", false, undefined],
    ["Dm#5add11", false, undefined],
    ["F6/9/A", false, undefined],
  ])("validates resolved mobile text %s", (text, nashville, error) => {
    const parsed = resolveChordEntry(text, null, nashville)
    const partials = parsed.kind === "chord" ? parsed.chord : parsed.kind === "nashville" ? parsed.nashvilleChord : null
    expect(partials).not.toBeNull()
    expect(mobilePartialError(partials!)).toBe(error)
  })
})
