import { useState, useEffect, useLayoutEffect, useRef } from "react"
import { useChartStore } from "@/lib/store"
import { ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react"
import type { LayoutResult } from "@/lib/layout/types"
import { MobileChordEntry } from "./MobileChordEntry"
import { TouchControls } from "./TouchControls"
import { SelectionProperties } from "./PropertiesPanel"

interface MobileBarProps {
  layout: LayoutResult | null
}

export function MobileBar({ layout }: MobileBarProps) {
  const [expanded, setExpanded] = useState(false)
  const [showProperties, setShowProperties] = useState(false)
  const toolsRef = useRef<HTMLDivElement>(null)

  const selection = useChartStore((s) => s.ui.selection)
  const setSelection = useChartStore((s) => s.setSelection)
  const chart = useChartStore((s) => s.chart)
  const editMode = useChartStore((s) => s.ui.editMode)
  const setEditMode = useChartStore((s) => s.setEditMode)
  const panel = showProperties && selection ? "properties" : editMode
  // Store actions needed by SelectionProperties (so mobile gets the
  // same delete-bar / section-edit affordances as the sidebar).
  const updateSection = useChartStore((s) => s.updateSection)
  const setSectionTimeSignature = useChartStore((s) => s.setSectionTimeSignature)
  const deleteSection = useChartStore((s) => s.deleteSection)
  const addSection = useChartStore((s) => s.addSection)
  const updateMeasure = useChartStore((s) => s.updateMeasure)
  const updateBeat = useChartStore((s) => s.updateBeat)
  const setBeatDivision = useChartStore((s) => s.setBeatDivision)
  const addMeasure = useChartStore((s) => s.addMeasure)
  const deleteMeasure = useChartStore((s) => s.deleteMeasure)

  // Auto-expand when a slot is selected on mobile
  const prevSlotId = useRef(selection?.slotId)
  useEffect(() => {
    if (selection?.slotId && selection.slotId !== prevSlotId.current) {
      setExpanded(true)
      setShowProperties(false)
    }
    prevSlotId.current = selection?.slotId
  }, [selection?.slotId])

  useLayoutEffect(() => {
    if (toolsRef.current) toolsRef.current.scrollTop = 0
  }, [selection?.slotId, panel])

  const entries = layout?.positionMap.entries ?? []
  const currentIdx = selection?.slotId
    ? entries.findIndex((e) => e.target.slotId === selection.slotId)
    : -1
  const navigate = (index: number) => {
    if (useChartStore.getState().ui.selection !== selection) return
    setSelection({ type: "slot", ...entries[index].target })
  }
  const previous = currentIdx > 0 ? () => navigate(currentIdx - 1) : undefined
  const next = currentIdx >= 0 && currentIdx < entries.length - 1 ? () => navigate(currentIdx + 1) : undefined

  if (!expanded) {
    return (
      <div className="mobile-keyboard hidden max-md:block">
        <button
          className="mobile-kb-open fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-lg active:scale-95 transition-transform"
          onClick={() => setExpanded(true)}
        >
          <ChevronUp className="h-4 w-4" />
          Tools
        </button>
      </div>
    )
  }

  return (
    <div className="mobile-keyboard hidden max-md:block shrink-0 z-50 border-t bg-background shadow-[0_-4px_20px_rgba(0,0,0,0.1)]">
      {panel === "chord" ? (
        <MobileChordEntry previous={previous} next={next} />
      ) : (
        <div className="mobile-kb-nav">
          <button type="button" className="mobile-kb-nav-btn" onClick={previous} disabled={!previous} aria-label="Previous beat">
            <ChevronLeft size={22} aria-hidden="true" />
          </button>
          <span className="text-center text-xs text-muted-foreground">{selection ? "Selection tools" : "Tap a beat"}</span>
          <button type="button" className="mobile-kb-nav-btn" onClick={next} disabled={!next} aria-label="Next beat">
            <ChevronRight size={22} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="mobile-kb-modes" role="group" aria-label="Editing mode">
        {(["chord", "rhythm", "properties"] as const).map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={panel === mode}
            disabled={mode === "properties" && !selection}
            onClick={() => {
              setShowProperties(mode === "properties")
              if (mode !== "properties") setEditMode(mode)
            }}
          >
            {mode[0].toUpperCase() + mode.slice(1)}
          </button>
        ))}
        <button
          type="button"
          className="mobile-kb-nav-btn"
          onClick={() => { setExpanded(false); setShowProperties(false) }}
          aria-label="Close tools"
        >
          <ChevronDown size={22} aria-hidden="true" />
        </button>
      </div>

      <div ref={toolsRef} className="mobile-kb-tools">
        {panel !== "properties" ? <TouchControls key={panel} /> : selection && (
          <div className="mobile-kb-selection px-3 py-2">
            <SelectionProperties
              selection={selection}
              chart={chart}
              updateSection={updateSection}
              setSectionTimeSignature={setSectionTimeSignature}
              deleteSection={deleteSection}
              addSection={addSection}
              updateMeasure={updateMeasure}
              updateBeat={updateBeat}
              setBeatDivision={setBeatDivision}
              addMeasure={addMeasure}
              deleteMeasure={deleteMeasure}
            />
          </div>
        )}
      </div>
    </div>
  )
}
