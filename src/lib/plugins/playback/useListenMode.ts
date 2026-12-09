import { useEffect } from "react"
import { nashvilleToChord } from "@/lib/nashville"
import { useChartStore, type ChartState } from "@/lib/store"
import { ensureLoaded, playChord, stopAll } from "./audio-engine"
import { usePlaybackStore } from "./playback-store"

function selectedHarmony({ chart, ui: { selection } }: ChartState) {
  if (!selection?.slotId) return null

  const section = chart.sections.find(({ id }) => id === selection.sectionId)
  const measure = section?.measures.find(({ id }) => id === selection.measureId)
  const beat = measure?.beats.find(({ id }) => id === selection.beatId)
  const slot = beat?.slots.find(({ id }) => id === selection.slotId)
  if (!slot || slot.noChord) return null

  // Both uses the absolute chord as its main row, just like Chords.
  const chord = slot.nashvilleChord && (chart.meta.notationDisplay === "nashville" || !slot.chord)
    ? nashvilleToChord(slot.nashvilleChord, chart.meta.key)
    : slot.chord
  if (!chord) return null

  const extensions = [...new Set(chord.extensions)].sort()
  return { chord, key: JSON.stringify([chord.root, chord.quality, chord.bass || null, extensions]) }
}

type Harmony = NonNullable<ReturnType<typeof selectedHarmony>>
type AuditionSource = "listen" | "replay"
let active: { source: AuditionSource } | null = null
let lastPlayed: { key: string; index: number } | null = null

function cancelAudition() {
  active = null
  stopAll()
}

function loadSounds() {
  const { setLoading } = usePlaybackStore.getState()
  void ensureLoaded(() => setLoading(true), () => setLoading(false)).catch(() => setLoading(false))
}

function audition(harmony: Harmony, source: AuditionSource) {
  cancelAudition()
  const request = { source }
  active = request
  const isCurrent = () => active === request
  const { instrument, useBass, setVoicingLabel } = usePlaybackStore.getState()
  const index = lastPlayed?.key === harmony.key ? lastPlayed.index + 1 : 0

  loadSounds()
  void playChord(harmony.chord, index, instrument, useBass, isCurrent).then((result) => {
    if (!result || !isCurrent()) return
    lastPlayed = { key: harmony.key, index }
    setVoicingLabel(result.voicingLabel)
  }, () => {
    if (isCurrent()) setVoicingLabel(null)
  })
}

export function replaySelectedChord() {
  const harmony = selectedHarmony(useChartStore.getState())
  if (harmony) audition(harmony, "replay")
}

export function useListenMode() {
  useEffect(() => {
    if (usePlaybackStore.getState().listenMode) loadSounds()

    const unsubscribeChart = useChartStore.subscribe((state, previous) => {
      const selectionChanged = state.ui.selection !== previous.ui.selection
      if (!selectionChanged && state.chart === previous.chart) return
      const harmony = selectedHarmony(state)
      const harmonyChanged = harmony?.key !== selectedHarmony(previous)?.key
      if (!selectionChanged && !harmonyChanged) return

      const { listenMode, setVoicingLabel } = usePlaybackStore.getState()
      if (harmonyChanged || !harmony) {
        lastPlayed = null
        setVoicingLabel(null)
      }

      // Switching notation can change the source without editing the chord.
      const displayChanged = state.chart.meta.notationDisplay !== previous.chart.meta.notationDisplay
      if (listenMode && harmony && (selectionChanged || !displayChanged)) audition(harmony, "listen")
      else cancelAudition()
    })

    const unsubscribePlayback = usePlaybackStore.subscribe((state, previous) => {
      if (state.instrument !== previous.instrument || state.useBass !== previous.useBass) {
        cancelAudition()
        lastPlayed = null
        state.setVoicingLabel(null)
      }
      if (state.listenMode !== previous.listenMode) {
        if (state.listenMode) loadSounds()
        else if (active?.source === "listen") cancelAudition()
      }
    })

    return () => {
      unsubscribeChart()
      unsubscribePlayback()
      cancelAudition()
      lastPlayed = null
    }
  }, [])
}
