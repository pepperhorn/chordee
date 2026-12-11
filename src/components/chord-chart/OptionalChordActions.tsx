import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { optionalEditContext } from "@/lib/optionalGroups"
import { useChartStore } from "@/lib/store"
import { formatChord } from "@/lib/utils"

export function OptionalChordActions() {
  const selection = useChartStore((state) => state.ui.selection)
  const section = useChartStore((state) => state.chart.sections.find(({ id }) => id === state.ui.selection?.sectionId))
  const editable = useChartStore((state) => !state.ui.readOnly && state.ui.viewMode === "full")
  if (!editable || !section || !selection?.slotId) return null
  const context = optionalEditContext(section, selection.slotId)
  if (!context) return null
  return <SlotActions key={selection.slotId} sectionId={section.id} context={context} />
}

function SlotActions({ context, sectionId }: {
  context: NonNullable<ReturnType<typeof optionalEditContext>>
  sectionId: string
}) {
  const { slot, previous, insideGroup, canEnd } = context
  const label = slot.optional ? "Edit optional chord" : "Add optional chord"
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")
  const [extend, setExtend] = useState(false)
  const [error, setError] = useState("")
  function openChange(next: boolean) {
    if (next) {
      setValue(slot.optional ? formatChord(slot.optional.chord) : "")
      setExtend(insideGroup)
      setError("")
    }
    setOpen(next)
  }
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label="Optional chord actions">
      <Dialog open={open} onOpenChange={openChange}>
        <DialogTrigger asChild><Button size="sm" variant="outline">{label}…</Button></DialogTrigger>
        <DialogContent className="max-w-sm">
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>Enter a chord name for the alternate row. The primary changes stay as written.</DialogDescription>
          <form className="grid gap-3" onSubmit={(event) => {
            event.preventDefault()
            const result = useChartStore.getState().setOptionalChord(sectionId, slot.id, value, extend)
            if (result) setError(result)
            else setOpen(false)
          }}>
            <label className="grid gap-1 text-sm">Optional chord
              <Input className="text-base" value={value} placeholder="Bm7b5/F" autoComplete="off" spellCheck={false}
                aria-invalid={!!error} onChange={(event) => { setValue(event.target.value); setError("") }} />
            </label>
            {!slot.optional && previous && (
              <label className="grid gap-1 text-sm">Optional group
                <select className="rounded-md border bg-background p-2 text-base" value={extend ? "extend" : "new"}
                  onChange={(event) => setExtend(event.target.value === "extend")}>
                  <option value="new" disabled={insideGroup}>Start a new group</option>
                  <option value="extend">Extend previous group ({formatChord(previous.chord)})</option>
                </select>
              </label>
            )}
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <Button type="submit">Save optional chord</Button>
          </form>
        </DialogContent>
      </Dialog>
      {canEnd && <Button size="sm" variant="outline" onClick={() =>
        useChartStore.getState().endOptionalGroup(sectionId, slot.id)}>End group here</Button>}
      {slot.optional && <Button size="sm" variant="outline" onClick={() =>
        useChartStore.getState().removeOptionalChord(sectionId, slot.id)}>Remove optional chord</Button>}
    </div>
  )
}
