import { describe, expect, it } from "vitest"
import { resolveChordEntry } from "./chordParser"
import { changeMobileExtension, changeMobileQuality, mobileNinthToRestore, mobilePartialError } from "./mobileChordPartials"

const alter = (quality: string, token: "b9" | "#9", extensions = ["#11"]) =>
  changeMobileExtension({ quality, extensions }, token, ["b9", "#9", "b9#9"])

describe("mobile chord partials", () => {
  it.each([
    ["9", "dom7"], ["maj9", "maj7"], ["min9", "min7"], ["sus9", "sus4"],
    ["11", "11"], ["13", "13"],
  ])("alters %s without adding an explicit natural ninth", (quality, base) => {
    expect(alter(quality, "#9")).toEqual({ quality: base, extensions: ["#11", "#9"] })
    expect(alter(base, "b9", ["#11", "#9"])).toEqual({ quality: base, extensions: ["#11", "b9#9"] })
    expect(alter(base, "#9", ["#11", "b9#9"])).toEqual({ quality: base, extensions: ["#11", "b9"] })
  })

  it.each(["9", "maj9", "min9", "sus9", "11", "13"])("can select a natural ninth on %s again", (quality) => {
    const extensions = ["b9#9", "add4"]
    expect(mobileNinthToRestore(quality, extensions)).toBe(quality)
    expect(changeMobileQuality({ quality, extensions }, quality, true)).toEqual({ quality, extensions: ["add4"] })
  })

  it("allows a standalone 6/9 only without competing partials", () => {
    expect(changeMobileQuality({ quality: "maj" }, "69")).toMatchObject({ quality: "69" })
    expect(changeMobileQuality({ quality: "9" }, "69")).toBeNull()
    expect(changeMobileQuality({ quality: "maj", extensions: ["add4"] }, "69")).toBeNull()
    expect(changeMobileExtension({ quality: "69" }, "no3", ["no3"])).toBeNull()
    expect(changeMobileQuality({ quality: "69" }, "min")).toMatchObject({ quality: "min" })
    expect(changeMobileQuality({ quality: "9", extensions: ["6/9", "#11"] }, "69")).toEqual({
      quality: "9", extensions: ["#11"],
    })
  })

  it("replaces omissions without changing unrelated extensions", () => {
    expect(changeMobileExtension({ quality: "dom7", extensions: ["no3", "add4", "#5"] }, "no5", ["no5"])).toEqual({
      quality: "dom7", extensions: ["add4", "no5"],
    })
    expect(changeMobileExtension({ quality: "dom7", extensions: ["no5", "add4"] }, "#5", ["b5", "#5"])).toEqual({
      quality: "dom7", extensions: ["add4", "#5"],
    })
    expect(changeMobileExtension({ quality: "dom7", extensions: ["no5", "add4"] }, "no3", ["no3"])).toEqual({
      quality: "dom7", extensions: ["add4", "no3"],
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
    ["Fadd9#9", false, "Choose a natural or altered ninth."],
    ["F76/9", false, "Use 6/9 on its own."],
    ["F6/9add4", false, "Use 6/9 on its own."],
    ["F7no3no5", false, "Use one omission."],
    ["Fadd2add13", false, "Use one add."],
    ["F7add4add11", false, "Use one add."],
    ["F7b5no5", false, "Use one fifth change."],
    ["F7b9#9/A", false, undefined],
    ["Fsus4b9", false, undefined],
    ["F13#9no3add13", false, undefined],
    ["F6/9/A", false, undefined],
  ])("validates resolved mobile text %s", (text, nashville, error) => {
    const parsed = resolveChordEntry(text, null, nashville)
    const partials = parsed.kind === "chord" ? parsed.chord : parsed.kind === "nashville" ? parsed.nashvilleChord : null
    expect(partials).not.toBeNull()
    expect(mobilePartialError(partials!)).toBe(error)
  })
})
