import { clearCache } from "@chenglou/pretext"
import { useEffect, useState } from "react"
import { measurementCache } from "./cache"
import { clearPrintWidths } from "./printWidths"

export async function ensureFontsReady(fonts: string[] = []): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return
  await Promise.all(fonts.map((font) => document.fonts.load(font, "A0\uE030")))
  await document.fonts.ready
}

export function invalidateFontReadyState(): void {
  measurementCache.clear()
  clearPrintWidths()
  clearCache()
}

export function useLayoutFontsReady(fontsKey: string | null) {
  const [ready, setReady] = useState<{ fontsKey: string | null } | null>(null)
  useEffect(() => {
    if (fontsKey === null) return
    let active = true
    const fonts: string[] = JSON.parse(fontsKey)
    async function load() {
      try {
        await ensureFontsReady(fonts)
      } catch {
        if (active) setReady(null)
        return
      }
      if (!active) return
      invalidateFontReadyState()
      setReady({ fontsKey })
    }
    void load()
    window.addEventListener("online", load)
    return () => {
      active = false
      window.removeEventListener("online", load)
    }
  }, [fontsKey])
  return ready?.fontsKey === fontsKey ? ready : null
}
