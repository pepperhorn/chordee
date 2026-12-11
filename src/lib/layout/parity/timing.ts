import { SAMPLE_CHART } from "../../sampleChart"
import { measurementCache } from "../cache"
import { computeLayout } from "../engine"
import { invalidateFontReadyState } from "../fontReady"
import { layoutConfig } from "./fixtures"

export function measure() {
  const chart = structuredClone(SAMPLE_CHART)
  chart.sections = Array.from({ length: 4 }, (_, index) => chart.sections.map((section) => ({
    ...section, id: `${section.id}-${index}`,
    measures: section.measures.map((measure) => ({
      ...measure, id: `${measure.id}-${index}`,
      beats: measure.beats.map((beat) => ({
        ...beat, id: `${beat.id}-${index}`,
        slots: beat.slots.map((slot) => ({ ...slot, id: `${slot.id}-${index}` })),
      })),
    })),
  }))).flat()
  const config = layoutConfig(chart, 768)
  const narrow = layoutConfig(chart, 390)
  const full = () => computeLayout(chart, config)
  const batchSize = 16
  const rounds = 40
  for (let i = 0; i < 100; i++) full()
  const median = (times: number[]) => times.sort((a, b) => a - b)[Math.floor(times.length / 2)]
  const warm = median(Array.from({ length: rounds }, () => {
    const start = performance.now()
    for (let i = 0; i < batchSize; i++) full()
    return (performance.now() - start) / batchSize
  }))
  const resetWidthCache = median(Array.from({ length: rounds }, () => {
    measurementCache.clear()
    const start = performance.now()
    full()
    return performance.now() - start
  }))

  let measurements = 0
  const canvas = CanvasRenderingContext2D.prototype
  const offscreen = OffscreenCanvasRenderingContext2D.prototype
  const measureCanvas = canvas.measureText
  const measureOffscreen = offscreen.measureText
  canvas.measureText = function (text) { measurements++; return measureCanvas.call(this, text) }
  offscreen.measureText = function (text) { measurements++; return measureOffscreen.call(this, text) }
  try {
    measurementCache.clear()
    invalidateFontReadyState()
    const wideLayout = full()
    const initialMeasurements = measurements
    const narrowLayout = computeLayout(chart, narrow)
    return {
      bars: chart.sections.reduce((count, section) => count + section.measures.length, 0),
      rounds, batchSize, medianWarmMs: warm, medianResetWidthCacheMs: resetWidthCache,
      initialMeasurements, resizeMeasurements: measurements - initialMeasurements,
      cacheSize: measurementCache.size, wideLines: wideLayout.lines.length, narrowLines: narrowLayout.lines.length,
    }
  } finally {
    canvas.measureText = measureCanvas
    offscreen.measureText = measureOffscreen
  }
}
