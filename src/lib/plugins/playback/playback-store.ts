import { create } from "zustand"

export interface PlaybackState {
  listenMode: boolean
  instrument: "piano" | "guitar"
  useBass: boolean
  loading: boolean
  currentVoicingLabel: string | null

  toggleListenMode: () => void
  setInstrument: (instrument: "piano" | "guitar") => void
  setUseBass: (useBass: boolean) => void
  setLoading: (loading: boolean) => void
  setVoicingLabel: (label: string | null) => void
}

export const usePlaybackStore = create<PlaybackState>()((set) => ({
  listenMode: true,
  instrument: "piano",
  useBass: true,
  loading: false,
  currentVoicingLabel: null,

  toggleListenMode: () => set((s) => ({ listenMode: !s.listenMode })),
  setInstrument: (instrument) => set({ instrument }),
  setUseBass: (useBass) => set({ useBass }),
  setLoading: (loading) => set({ loading }),

  setVoicingLabel: (label) => set({ currentVoicingLabel: label }),
}))
