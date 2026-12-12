import { describe, expect, it } from "vitest"
import { INSTRUMENTS, lookupGuitarChord, positionToMidi } from "@pepperhorn/chordl-guitar"
import { aprilShowers } from "../../scripts/fixtures/april-showers"
import { collectGuitarFrames, resolveGuitarFrames, selectedGuitarFrame } from "./guitarFrames"
import { harmonyKey, selectedHarmony } from "./plugins/playback/harmony"
import { ChordChartSchema, type Chord } from "./schema"
import { useChartStore } from "./store"

const guitar = INSTRUMENTS.guitar

describe("guitar frames", () => {
  it("lists distinct harmonies in first-seen order, including optional and Nashville-only chords", () => {
    const chart = aprilShowers()
    const beats = chart.sections[0].measures[7].beats
    beats[1].slots[0].nashvilleChord = { degree: "1", quality: "6" }
    beats[2].slots[0].nashvilleChord = { degree: "5", quality: "min" }
    beats[3].slots[0].chord = { root: "C", quality: "maj" }
    beats[3].slots[0].noChord = true
    expect(collectGuitarFrames(chart).map(({ label }) => label)).toEqual([
      "G6", "F7", "F#dim", "Bm7b5/F", "Bbmaj7", "Bm7", "Cmaj7", "D7", "Em7", "Am7", "Dm",
    ])
    expect(harmonyKey({ root: "C", quality: "9", extensions: ["#11", "b9", "#11"] }))
      .toBe(harmonyKey({ root: "C", quality: "9", extensions: ["b9", "#11"] }))
  })

  it("resolves inherited harmonies and stops inheritance at N.C.", () => {
    const chart = aprilShowers()
    const [first, inherited, noChord, reset] = chart.sections[0].measures[0].beats
    noChord.slots[0].noChord = true
    const selected = (beat: typeof first) => {
      const state = useChartStore.getState()
      return {
        ...state, chart,
        ui: { ...state.ui, selection: {
          type: "slot" as const, sectionId: "april", measureId: "april-bar-1", beatId: beat.id, slotId: beat.slots[0].id,
        } },
      }
    }
    expect(selectedHarmony(selected(inherited), false)).toBeNull()
    expect(selectedHarmony(selected(inherited), true)).toEqual(selectedHarmony(selected(first), true))
    expect(selectedHarmony(selected(noChord), true)).toBeNull()
    expect(selectedHarmony(selected(reset), true)).toBeNull()
  })

  it.each<[Chord, string, string?]>([
    [{ root: "G", quality: "6" }, "G6"],
    [{ root: "F", quality: "dom7" }, "F7"],
    [{ root: "D", quality: "maj", bass: "F#", bassOnly: true }, "D/F#"],
    [{ root: "B", quality: "hdim7", bass: "F" }, "Bm7b5", "/F"],
    [{ root: "C", quality: "minmaj7" }, "Cmmaj7"],
    [{ root: "C", quality: "13" }, "C13"],
  ])("uses the chordl position and MIDI for %j", (chord, lookup, bassMarker) => {
    const result = lookupGuitarChord(lookup, "guitar")!
    expect(result).toBeTruthy()
    const frames = resolveGuitarFrames(chord)
    expect(frames.bassMarker).toBe(bassMarker)
    const frame = selectedGuitarFrame(frames, result.positions.at(-1))
    expect(frame?.position).toEqual(result.positions.at(-1))
    expect(frame?.midiNotes).toEqual(positionToMidi(result.positions.at(-1)!, guitar.openMidi))
    expect(selectedGuitarFrame(frames, frame?.position, true)?.position).toEqual(result.positions[0])
  })

  it("leaves unsupported harmony without a shape", () => {
    const frames = resolveGuitarFrames({ root: "C", quality: "dom7", extensions: ["#9", "b13"], bass: "Ab" })
    expect(frames.label).toBe("C7#9b13/Ab")
    expect(selectedGuitarFrame(frames)).toBeNull()
  })

  it("round-trips absent, present and stale selections", () => {
    const chart = aprilShowers()
    const [first] = collectGuitarFrames(chart)
    const roundTrip = () => ChordChartSchema.parse(JSON.parse(JSON.stringify(chart)))
    expect(roundTrip()).toEqual(chart)
    const { frets, baseFret } = selectedGuitarFrame(first, undefined, true)!.position
    chart.meta.guitarFrames = { enabled: true, selections: { [first.key]: { frets, baseFret } } }
    expect(roundTrip()).toEqual(chart)
    expect(selectedGuitarFrame(first, roundTrip().meta.guitarFrames?.selections[first.key])?.indicator).toMatch(/^2\//)
    chart.meta.guitarFrames.selections[first.key].baseFret = 50
    expect(selectedGuitarFrame(first, roundTrip().meta.guitarFrames?.selections[first.key])?.indicator).toMatch(/^1\//)
  })

  it("undoes and redoes the frame choice and toggle", () => {
    const chart = aprilShowers()
    const [first] = collectGuitarFrames(chart)
    const position = selectedGuitarFrame(first, undefined, true)!.position
    const { openLocalDocument, toggleGuitarFrames, setGuitarFrameSelection, undo, redo } = useChartStore.getState()
    const frames = () => useChartStore.getState().chart.meta.guitarFrames
    openLocalDocument(chart)
    toggleGuitarFrames()
    setGuitarFrameSelection(first.key, position)
    expect(frames()?.selections[first.key]).toEqual({ frets: position.frets, baseFret: position.baseFret })
    undo()
    expect(frames()).toEqual({ enabled: true, selections: {} })
    undo()
    expect(frames()).toBeUndefined()
    redo()
    redo()
    expect(selectedGuitarFrame(first, frames()?.selections[first.key])?.indicator).toMatch(/^2\//)
  })

  it("keeps shared chart choices local to the open document", () => {
    const chart = aprilShowers()
    chart.meta.guitarFrames = { enabled: true, selections: {} }
    const [first] = collectGuitarFrames(chart)
    const { openSharedDocument, openLocalDocument, setGuitarFrameSelection } = useChartStore.getState()
    openSharedDocument(chart, { readOnly: true, canFork: false, activeShare: null })
    setGuitarFrameSelection(first.key, selectedGuitarFrame(first, undefined, true)!.position)
    const { chart: shared, ui, history } = useChartStore.getState()
    expect(shared).toEqual(chart)
    expect(history).toHaveLength(1)
    expect(selectedGuitarFrame(first, ui.guitarFrameOverrides[first.key])?.indicator).toMatch(/^2\//)
    openLocalDocument(chart)
    expect(useChartStore.getState().ui.guitarFrameOverrides).toEqual({})
  })
})
