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
  return { chord, key: JSON.stringify([chord.root, chord.quality, chord.bass || chord.root, extensions]) }
}

export function useListenMode() {
  const listenMode = usePlaybackStore((s) => s.listenMode)

  useEffect(() => {
    if (!listenMode) return

    const playback = usePlaybackStore.getState()
    void ensureLoaded(
      () => playback.setLoading(true),
      () => playback.setLoading(false)
    ).catch(() => playback.setLoading(false))

    let latest = 0
    const unsubscribe = useChartStore.subscribe((state, previous) => {
      const selectionChanged = state.ui.selection !== previous.ui.selection
      if (!selectionChanged && state.chart === previous.chart) return
      if (!usePlaybackStore.getState().listenMode) return

      const harmony = selectedHarmony(state)
      if (!selectionChanged && harmony?.key === selectedHarmony(previous)?.key) return

      const request = ++latest
      const isCurrent = () => request === latest && usePlaybackStore.getState().listenMode
      stopAll()

      // Switching notation can change the source without editing the chord.
      const displayChanged = state.chart.meta.notationDisplay !== previous.chart.meta.notationDisplay
      if (!harmony || (!selectionChanged && displayChanged)) {
        usePlaybackStore.setState({ lastPlayedChord: null, currentVoicingIndex: 0, currentVoicingLabel: null })
        return
      }

      if (selectionChanged) playback.resetVoicing(harmony.key)
      else usePlaybackStore.setState({ lastPlayedChord: harmony.key, currentVoicingIndex: 0 })
      const { currentVoicingIndex, instrument, useBass } = usePlaybackStore.getState()
      void playChord(harmony.chord, currentVoicingIndex, instrument, useBass, isCurrent)
        .then((result) => {
          if (result && isCurrent()) playback.setVoicingLabel(result.voicingLabel)
        }, () => {
          if (isCurrent()) playback.setVoicingLabel(null)
        })
    })

    return () => {
      latest++
      unsubscribe()
      stopAll()
    }
  }, [listenMode])
}
