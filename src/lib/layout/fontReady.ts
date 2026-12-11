import { clearCache } from "@chenglou/pretext"
import { useEffect, useState } from "react"
import { measurementCache } from "./cache"
import { clearPrintWidths } from "./printWidths"

const FONT_WAIT_MS = 1500
const FONT_SAMPLE = "A0\uE030"
const bundledFaces = new Set(["Petaluma", "PetalumaScript", "PetalumaText", "Bravura", "BravuraText"])

export async function ensureFontsReady(fonts: string[] = []): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return
  await Promise.all(fonts.map((font) => document.fonts.load(font, FONT_SAMPLE)))
  await document.fonts.ready
}

export function invalidateFontReadyState(): void {
  measurementCache.clear()
  clearPrintWidths()
  clearCache()
}

function retryFailedFaces(fonts: FontFaceSet, requested: string[], onLoaded: () => void): void {
  const faces = [...fonts]
  const requestedFamilies = new Set(requested.flatMap((font) => font.split(/[\s,"']+/)))
  for (const family of bundledFaces) {
    if (!requestedFamilies.has(family)) continue
    const known = faces.filter((face) => face.family.replace(/^["']|["']$/g, "") === family)
    if (!known.length || !known.every((face) => face.status === "error")) continue

    // A CSS FontFace in the error state cannot be loaded again.
    const retry = new FontFace(family, `url("/fonts/${family}.woff2")`)
    fonts.add(retry)
    void retry.load().then(onLoaded, () => { fonts.delete(retry) })
  }
}

export function useLayoutFontsReady(fontsKey: string | null) {
  const [ready, setReady] = useState<{ fontsKey: string } | null>(null)
  useEffect(() => {
    if (fontsKey === null) return
    const fontSet = document.fonts
    const requested: string[] = JSON.parse(fontsKey)
    let active = true
    let released = false
    let fellBack = false
    const publish = () => {
      if (!active) return
      invalidateFontReadyState()
      setReady({ fontsKey })
    }
    if (!fontSet) {
      publish()
      return
    }
    function release(fallback: boolean) {
      if (released) return
      released = true
      fellBack = fallback
      window.clearTimeout(timer)
      publish()
    }
    const useFallback = () => release(true)
    const timer = window.setTimeout(useFallback, FONT_WAIT_MS)
    const refresh = () => { if (fellBack) publish() }
    const retry = () => retryFailedFaces(fontSet, requested, refresh)
    fontSet.addEventListener("loadingdone", refresh)
    window.addEventListener("online", retry)
    const loads = requested.map((font) => fontSet.load(font, FONT_SAMPLE).then(refresh))
    void Promise.all(loads).then(() => release(false), useFallback)
    return () => {
      active = false
      window.clearTimeout(timer)
      fontSet.removeEventListener("loadingdone", refresh)
      window.removeEventListener("online", retry)
    }
  }, [fontsKey])
  return ready?.fontsKey === fontsKey ? ready : null
}
