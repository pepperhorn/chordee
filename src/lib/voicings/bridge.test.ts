import { describe, expect, it } from "vitest"
import { parseChord } from "../chordParser"
import { chordToPitchClasses } from "./bridge"
import { noteToMidi } from "./note-utils"
import { generateWrittenVariants } from "./variants"

describe("written pitches for mobile extension spellings", () => {
  it("keeps the minor third, sharp 11, ninth and 13 in the promoted chord", () => {
    const legacy = parseChord("Abm9#11add13/Eb").chord!
    const promoted = parseChord("Abm13#11/Eb").chord!
    const midi = (chord: typeof promoted) =>
      generateWrittenVariants(chord)![0].notes.map(({ midi }) => midi)
    expect(midi(legacy)).toEqual([68, 71, 75, 78, 82, 86, 89])
    expect(midi(promoted)).toEqual(midi(legacy))
    expect(promoted.bass).toBe("Eb")
    expect(midi(parseChord("Abm13b9#11/Eb").chord!)).toEqual([68, 71, 75, 78, 81, 86, 89])
  })

  it("plays the named and legacy D augmented as the same natural-root triad", () => {
    const named = chordToPitchClasses("D", "aug").map((pc) => noteToMidi(pc + "4"))
    const legacy = generateWrittenVariants({ root: "D", quality: "maj", extensions: ["#5"] })!
    expect(named).toEqual([62, 66, 70])
    expect(legacy[0].notes.map(({ midi }) => midi)).toEqual(named)
  })
})
