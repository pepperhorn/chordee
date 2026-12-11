import { useEffect } from "react"

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return

    let live = true
    let requesting = false
    let lock: WakeLockSentinel | undefined
    const release = (current: WakeLockSentinel | undefined) => {
      void current?.release().catch(() => {})
    }
    const sync = async () => {
      if (document.visibilityState !== "visible") {
        release(lock)
        lock = undefined
        return
      }
      if (requesting || (lock && !lock.released)) return
      requesting = true
      try {
        const current = await navigator.wakeLock.request("screen")
        if (live && document.visibilityState === "visible") lock = current
        else release(current)
      } catch {
        // Wake lock is optional. A refused request must not interrupt reading.
      } finally {
        requesting = false
      }
    }
    document.addEventListener("visibilitychange", sync)
    void sync()
    return () => {
      live = false
      document.removeEventListener("visibilitychange", sync)
      release(lock)
    }
  }, [active])
}
