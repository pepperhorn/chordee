import { useState, useEffect, useId } from "react"
import { ChevronLeft, ChevronRight, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { TimePanel } from "./TimePanel"
import { useChartStore } from "@/lib/store"
import { FONT_FAMILIES, NOTATION_FONT_FAMILIES, RELATIVE_SIZES, type RelativeSize } from "@/lib/fonts"
import { buildUserStyle, parseUserStyle } from "@/lib/userStyle"
import { downloadFile, uploadFile } from "@/lib/io"
import { BARLINE_TYPES, DYNAMICS, SECTION_PRESETS, TIME_SIGNATURES, NAVIGATION_TYPES } from "@/lib/constants"
import { formatChord } from "@/lib/utils"
import { ConfirmDialog } from "./ConfirmDialog"
import { TouchControls } from "./TouchControls"
import { OptionalChordActions } from "./OptionalChordActions"

export function PropertiesPanel() {
  const [collapsed, setCollapsed] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768
  )
  const [tab, setTab] = useState("chart")
  const [expandedFonts, setExpandedFonts] = useState<Record<string, boolean>>({})
  const toggleFontExpanded = (key: string) =>
    setExpandedFonts((prev) => ({ ...prev, [key]: !prev[key] }))
  const {
    updateMeta, setFontConfig, setJustificationStrategy, setMeasuresPerLineMode,
    setPaperTexture, setBgColor,
    updateSection, setSectionTimeSignature, updateMeasure, updateBeat, setBeatDivision, addSection, addMeasure,
    deleteSection, deleteMeasure,
  } = useChartStore()
  const chart = useChartStore((s) => s.chart)
  const meta = chart.meta
  const fontConfig = useChartStore((s) => s.ui.fontConfig)
  const justification = useChartStore((s) => s.ui.justificationStrategy)
  const measuresMode = useChartStore((s) => s.ui.measuresPerLineMode)
  const paperTexture = useChartStore((s) => s.ui.paperTexture)
  const bgColor = useChartStore((s) => s.ui.bgColor)

  // Derive page background mode from texture + bgColor for the picker
  type PageBgMode = "parchment" | "crumpled" | "flat"
  const pageBgMode: PageBgMode =
    paperTexture === "crumpled"
      ? "crumpled"
      : paperTexture === "none"
        ? "flat"
        : "parchment"
  const setPageBgMode = (mode: PageBgMode) => {
    if (mode === "parchment") setPaperTexture("subtle")
    else if (mode === "crumpled") setPaperTexture("crumpled")
    else setPaperTexture("none")
  }
  const selection = useChartStore((s) => s.ui.selection)
  const focusField = useChartStore((s) => s.ui.focusField)
  const setFocusField = useChartStore((s) => s.setFocusField)

  // Clicking a chart-level text item sets `focusField`. Open the panel, switch
  // to the Chart tab, then focus + select the matching input once it's mounted.
  useEffect(() => {
    if (!focusField) return
    setCollapsed(false)
    setTab("chart")
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const el = document.getElementById(`meta-field-${focusField}`) as HTMLInputElement | null
        if (el) {
          el.focus()
          el.select()
          el.scrollIntoView({ block: "center", behavior: "smooth" })
        }
        setFocusField(null)
      })
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [focusField, setFocusField])

  if (collapsed) {
    return (
      <div className="properties-panel-collapsed flex w-10 flex-col items-center border-l bg-background/95 pt-2 max-md:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Expand properties"
          className="panel-toggle h-8 w-8"
          onClick={() => setCollapsed(false)}
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>
      </div>
    )
  }

  return (
    <>
      {/* Backdrop overlay on mobile */}
      <div
        className="panel-backdrop hidden max-md:block fixed inset-0 z-40 bg-black/30"
        onClick={() => setCollapsed(true)}
      />
      <div
        role="complementary"
        className="properties-panel flex w-72 flex-col border-l bg-background/95 max-md:absolute max-md:right-0 max-md:top-0 max-md:bottom-0 max-md:z-50 max-md:shadow-xl"
      >
      <div className="panel-header flex items-center justify-between border-b px-3 py-2">
        <span className="panel-title text-sm font-medium">Properties</span>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Collapse properties"
          className="panel-toggle h-7 w-7"
          onClick={() => setCollapsed(true)}
        >
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <Tabs value={tab} onValueChange={setTab} className="w-full">
          <TabsList className="tab-list mx-3 mt-2 grid h-auto w-[calc(100%-1.5rem)] grid-cols-3 gap-1 p-1">
            <TabsTrigger value="chart" className="tab-chart text-xs">Chart</TabsTrigger>
            <TabsTrigger value="layout" className="tab-layout text-xs">Layout</TabsTrigger>
            <TabsTrigger value="tools" className="tab-tools text-xs">Tools</TabsTrigger>
          </TabsList>

          <TabsContent value="chart" className="chart-tab px-3 pb-4">
            {/* Metadata */}
            <div className="meta-section space-y-3 pt-2">
              {/* ── Musical settings first (Key / Tempo / Clef) ──────── */}

              <div className="field-group flex gap-2">
                <div className="field-group flex-1 space-y-1">
                  <Label htmlFor="meta-field-key" className="field-label text-xs">Key</Label>
                  <Input
                    id="meta-field-key"
                    className="field-input h-8 text-sm"
                    value={meta.key}
                    onChange={(e) => updateMeta({ key: e.target.value })}
                  />
                </div>
                <div className="field-group flex-1 space-y-1">
                  <Label htmlFor="meta-field-tempo" className="field-label text-xs">Tempo</Label>
                  <Input
                    id="meta-field-tempo"
                    className="field-input h-8 text-sm"
                    type="number"
                    value={meta.tempo}
                    onChange={(e) => updateMeta({ tempo: parseInt(e.target.value) || 120 })}
                  />
                </div>
              </div>

              <div className="field-group space-y-1">
                <span id="tempo-divisor-toggle-label" className="field-label text-xs">Tempo Note</span>
                <div role="group" aria-labelledby="tempo-divisor-toggle-label" className="tempo-divisor-toggle flex gap-0.5 rounded-md border border-input p-0.5">
                  {([
                    ["whole", "\uD834\uDD5D"],
                    ["half", "\uD834\uDD5E"],
                    ["quarter", "\u2669"],
                    ["eighth", "\u266A"],
                    ["sixteenth", "\uD834\uDD61"],
                  ] as const).map(([value, glyph]) => (
                    <button
                      key={value}
                      className={`tempo-divisor-btn flex-1 rounded-sm px-1 py-0.5 text-sm transition-colors ${
                        (meta.tempoDivisor ?? "quarter") === value
                          ? "bg-brand text-brand-foreground"
                          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                      }`}
                      aria-pressed={(meta.tempoDivisor ?? "quarter") === value}
                      aria-label={`${value} note`}
                      onClick={() => updateMeta({ tempoDivisor: value })}
                    >
                      {glyph}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group flex items-center gap-2">
                <input
                  type="checkbox"
                  id="show-tempo"
                  className="field-checkbox h-4 w-4 rounded border-input"
                  checked={meta.showTempo !== false}
                  onChange={(e) => updateMeta({ showTempo: e.target.checked })}
                />
                <Label htmlFor="show-tempo" className="field-label text-xs">
                  Show Tempo
                </Label>
              </div>

              {/* Clef & Key Signature */}
              <div className="clef-section space-y-3">
                <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Clef & Key Signature
                </Label>

                <div className="field-group space-y-1">
                  <Label htmlFor="chart-field-clef" className="field-label text-xs">Clef</Label>
                  <Select
                    value={meta.clef}
                    onValueChange={(v) => updateMeta({ clef: v as any })}
                  >
                    <SelectTrigger id="chart-field-clef" className="field-select h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="treble">Treble</SelectItem>
                      <SelectItem value="alto">Alto</SelectItem>
                      <SelectItem value="tenor">Tenor</SelectItem>
                      <SelectItem value="bass">Bass</SelectItem>
                      <SelectItem value="percussion">Percussion</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="clef-checkbox-grid grid grid-cols-2 gap-x-2 gap-y-1.5">
                  <div className="field-group flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="show-clef"
                      className="field-checkbox h-4 w-4 rounded border-input"
                      checked={meta.showClef ?? true}
                      onChange={(e) => updateMeta({ showClef: e.target.checked })}
                    />
                    <Label htmlFor="show-clef" className="field-label text-xs">
                      Show Clef
                    </Label>
                  </div>

                  <div className="field-group flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="show-key-sig"
                      className="field-checkbox h-4 w-4 rounded border-input"
                      checked={meta.showKeySignature}
                      onChange={(e) => updateMeta({ showKeySignature: e.target.checked })}
                    />
                    <Label htmlFor="show-key-sig" className="field-label text-xs">
                      Show Key Signature
                    </Label>
                  </div>
                </div>

                {(meta.showClef ?? true) && (
                  <div className="field-group space-y-1">
                    <span id="clef-display-toggle-label" className="field-label text-xs">Clef At</span>
                    <div role="group" aria-labelledby="clef-display-toggle-label" className="clef-display-toggle flex gap-0.5 rounded-md border border-input p-0.5">
                      {([
                        ["start", "Start"],
                        ["section", "Section"],
                        ["eachLine", "Each Line"],
                      ] as const).map(([value, label]) => (
                        <button
                          key={value}
                          className={`clef-display-btn flex-1 rounded-sm px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                            (meta.clefDisplay ?? "start") === value
                              ? "bg-brand text-brand-foreground"
                              : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                          }`}
                          aria-pressed={(meta.clefDisplay ?? "start") === value}
                          onClick={() => updateMeta({ clefDisplay: value })}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <p className="text-[10px] text-muted-foreground italic">
                Time signature is per-bar — select a bar and set it in the Tools tab.
              </p>

              <Separator className="meta-info-sep" />

              {/* ── Title / composer / copyright / style ─────────────── */}

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-title" className="field-label text-xs">Title</Label>
                <Input
                  id="meta-field-title"
                  className="field-input h-8 text-sm"
                  value={meta.title}
                  onChange={(e) => updateMeta({ title: e.target.value })}
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-subtitle" className="field-label text-xs">Subtitle</Label>
                <Input
                  id="meta-field-subtitle"
                  className="field-input h-8 text-sm"
                  value={meta.subtitle ?? ""}
                  onChange={(e) => updateMeta({ subtitle: e.target.value })}
                  placeholder="Optional subtitle"
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-composer" className="field-label text-xs">Composer</Label>
                <Input
                  id="meta-field-composer"
                  className="field-input h-8 text-sm"
                  value={meta.composer}
                  onChange={(e) => updateMeta({ composer: e.target.value })}
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-arranger" className="field-label text-xs">Arranger</Label>
                <Input
                  id="meta-field-arranger"
                  className="field-input h-8 text-sm"
                  value={meta.arranger}
                  onChange={(e) => updateMeta({ arranger: e.target.value })}
                  placeholder="Optional"
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-copyright" className="field-label text-xs">Copyright</Label>
                <Input
                  id="meta-field-copyright"
                  className="field-input h-8 text-sm"
                  value={meta.copyright ?? ""}
                  onChange={(e) => updateMeta({ copyright: e.target.value })}
                  placeholder="© 2026 Your Name"
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-footerText" className="field-label text-xs">Footer Text</Label>
                <Input
                  id="meta-field-footerText"
                  className="field-input h-8 text-sm"
                  value={meta.footerText ?? ""}
                  onChange={(e) => updateMeta({ footerText: e.target.value })}
                  placeholder="Optional — shown below copyright"
                />
              </div>

              <div className="field-group space-y-1">
                <Label htmlFor="meta-field-style" className="field-label text-xs">Style</Label>
                <Input
                  id="meta-field-style"
                  className="field-input h-8 text-sm"
                  value={meta.style ?? ""}
                  onChange={(e) => updateMeta({ style: e.target.value })}
                  placeholder="e.g. Medium Swing"
                />
              </div>

            </div>
          </TabsContent>

          <TabsContent value="layout" className="layout-tab px-3 pb-4">
            <div className="pt-2 space-y-4">
              {/* Style import/export */}
              <div className="style-io-section space-y-2">
                <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  User Style
                </Label>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-style-export h-7 flex-1 text-[11px]"
                    onClick={() => {
                      const style = buildUserStyle(
                        fontConfig,
                        measuresMode,
                        meta.measuresPerLine,
                        justification,
                      )
                      const json = JSON.stringify(style, null, 2)
                      downloadFile(json, "chordee-style.json", "application/json")
                    }}
                  >
                    Export
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="btn-style-import h-7 flex-1 text-[11px]"
                    onClick={async () => {
                      try {
                        const content = await uploadFile(".json")
                        const parsed = parseUserStyle(content)
                        if (!parsed) return
                        setFontConfig(parsed.fonts)
                        setMeasuresPerLineMode(parsed.layout.measuresPerLineMode)
                        if (parsed.layout.measuresPerLine != null) {
                          updateMeta({ measuresPerLine: parsed.layout.measuresPerLine })
                        }
                        setJustificationStrategy(parsed.layout.justification)
                      } catch {
                        /* user cancelled */
                      }
                    }}
                  >
                    Import
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground">
                  Saves layout + font settings as JSON. User accounts soon.
                </p>
              </div>

              <Separator className="layout-sep" />

              {/* Page background */}
              <div className="page-bg-section space-y-2">
                <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Page Background
                </Label>
                <div className="page-bg-picker grid grid-cols-3 gap-1">
                  {([
                    ["parchment", "Parchment"],
                    ["crumpled", "Crumpled"],
                    ["flat", "Flat"],
                  ] as const).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      className={`page-bg-btn rounded px-1.5 py-1 text-[11px] font-medium transition-colors ${
                        pageBgMode === mode
                          ? "bg-brand text-brand-foreground"
                          : "bg-muted text-muted-foreground hover:bg-muted/80"
                      }`}
                      onClick={() => setPageBgMode(mode)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {pageBgMode === "flat" && (
                  <div className="flat-color-row flex items-center gap-2 pt-1">
                    <Label htmlFor="chart-fill-color" className="field-label text-xs flex-1">Fill color</Label>
                    <label
                      className="page-bg-color-picker relative inline-flex h-8 w-14 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input bg-background hover:bg-accent"
                      title="Page background color"
                    >
                      <span
                        className="page-bg-swatch h-5 w-10 rounded-sm border border-border"
                        style={{ backgroundColor: bgColor || "#ffffff" }}
                      />
                      <input
                        id="chart-fill-color"
                        type="color"
                        className="sr-only"
                        value={bgColor || "#ffffff"}
                        onChange={(e) => setBgColor(e.target.value)}
                      />
                    </label>
                  </div>
                )}
              </div>

              <Separator className="layout-sep-2" />

              {/* Layout options */}
              <div className="layout-section space-y-3">
                <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Layout
                </Label>

                <div className="field-group space-y-1">
                  <Label htmlFor="chart-field-bars-mode" className="field-label text-xs">Bars Per Line</Label>
                  <Select
                    value={measuresMode}
                    onValueChange={(v) => setMeasuresPerLineMode(v as "auto" | "fixed")}
                  >
                    <SelectTrigger id="chart-field-bars-mode" className="field-select h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto</SelectItem>
                      <SelectItem value="fixed">Fixed ({meta.measuresPerLine})</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {measuresMode === "fixed" && (
                  <div className="field-group space-y-1">
                    <Label htmlFor="chart-field-bars-count" className="field-label text-xs">Measures Per Line</Label>
                    <Input
                      id="chart-field-bars-count"
                      className="field-input h-8 text-sm"
                      type="number"
                      min={1}
                      max={6}
                      value={meta.measuresPerLine}
                      onChange={(e) => updateMeta({ measuresPerLine: Math.min(6, Math.max(1, parseInt(e.target.value) || 4)) })}
                    />
                  </div>
                )}

                <div className="field-group space-y-1">
                  <Label htmlFor="chart-field-justification" className="field-label text-xs">Justification</Label>
                  <Select
                    value={justification}
                    onValueChange={(v) => setJustificationStrategy(v as "proportional" | "equal")}
                  >
                    <SelectTrigger id="chart-field-justification" className="field-select h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="proportional">Proportional</SelectItem>
                      <SelectItem value="equal">Equal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator className="font-sep" />

              {/* Font configuration */}
              <div className="font-section space-y-2">
                <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Fonts
                </Label>

                {/* Master scale modifier — multiplies every per-font size below */}
                <div className="global-scale-row rounded-md border border-input/50 p-2">
                  <SizeToggle
                    label="Overall size"
                    value={fontConfig.globalScale ?? "md"}
                    onChange={(v) => setFontConfig({ globalScale: v })}
                  />
                  <p className="mt-1 text-[10px] text-muted-foreground">
                    Scales every font below — useful as a one-tap zoom.
                  </p>
                </div>

                {(
                  [
                    ["chord", "Chord", "chordSize", "chordColor"],
                    ["heading", "Heading", "headingSize", "headingColor"],
                    ["subtitle", "Subtitle", "subtitleSize", "subtitleColor"],
                    ["body", "Body", "bodySize", "bodyColor"],
                    ["lyric", "Lyric", "lyricSize", "lyricColor"],
                    ["dynamic", "Dynamic", "dynamicSize", "dynamicColor"],
                    ["rehearsal", "Rehearsal / Section", "rehearsalSize", "rehearsalColor"],
                    ["timeSignature", "Time Signature", "timeSignatureSize", "timeSignatureColor"],
                    ["clef", "Clef & Key Sig", "clefSize", "clefColor"],
                    ["barline", "Barlines", "barlineSize", "barlineColor"],
                  ] as const
                ).map(([fontKey, label, sizeKey, colorKey]) => {
                  const isExpanded = !!expandedFonts[fontKey]
                  // Clef, key signature, and barline MUST come from a
                  // SMuFL notation font — other families don't ship the
                  // glyphs. Restrict the picker so users can't pick a
                  // text font and get tofu.
                  const notationOnly = fontKey === "clef" || fontKey === "barline"
                  const families = notationOnly ? NOTATION_FONT_FAMILIES : FONT_FAMILIES
                  return (
                    <div key={fontKey} className="field-group space-y-1.5 rounded-md border border-input/50 p-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor={`chart-font-${fontKey}`} className="field-label text-xs font-medium">{label}</Label>
                        <button
                          type="button"
                          className="font-expand-toggle rounded hover:bg-accent p-0.5"
                          onClick={() => toggleFontExpanded(fontKey)}
                          aria-expanded={isExpanded}
                          aria-label={isExpanded ? `Collapse ${label} details` : `Expand ${label} details`}
                          title={isExpanded ? "Hide size" : "Show size"}
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                      <div className="font-color-row flex items-center gap-1.5">
                        <Select
                          value={fontConfig[fontKey]}
                          onValueChange={(v) => setFontConfig({ [fontKey]: v })}
                        >
                          <SelectTrigger id={`chart-font-${fontKey}`} className="field-select h-8 text-sm flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {families.map((f) => (
                              <SelectItem key={f.value} value={f.value}>
                                {f.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <label
                          className="font-color-picker relative inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-input bg-background hover:bg-accent"
                          title={`${label} color`}
                        >
                          <span
                            className="font-color-swatch h-4 w-4 rounded-sm border border-border"
                            style={{ backgroundColor: fontConfig[colorKey] ?? "#000000" }}
                          />
                          <input
                            aria-label={`${label} color`}
                            type="color"
                            className="sr-only"
                            value={fontConfig[colorKey] ?? "#000000"}
                            onChange={(e) => setFontConfig({ [colorKey]: e.target.value })}
                          />
                        </label>
                      </div>
                      {isExpanded && (
                        <SizeToggle
                          label={`${label} size`}
                          value={fontConfig[sizeKey] as RelativeSize}
                          onChange={(v) => setFontConfig({ [sizeKey]: v })}
                        />
                      )}
                    </div>
                  )
                })}

                {/* Line Spacing */}
                <SizeToggle
                  label="Line Spacing"
                  value={fontConfig.lineSpacing}
                  onChange={(v) => setFontConfig({ lineSpacing: v })}
                />
              </div>
            </div>
          </TabsContent>

          <TabsContent value="tools" className="tools-tab pb-4">
            <div className="tools-selection px-3 pt-2">
              <OptionalChordActions />
              {!selection ? (
                <p className="empty-selection text-sm text-muted-foreground">
                  Click a beat or slot to edit it
                </p>
              ) : (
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
              )}
            </div>
            <Separator className="my-4" />
            <TouchControls compact />
          </TabsContent>
        </Tabs>
      </ScrollArea>
    </div>
    </>
  )
}

// ── Selection-sensitive Properties ─────────────────────────────────────

export function SelectionProperties({
  selection,
  chart,
  updateSection,
  setSectionTimeSignature,
  deleteSection,
  addSection,
  updateMeasure,
  updateBeat,
  setBeatDivision,
  addMeasure,
  deleteMeasure,
}: {
  selection: NonNullable<ReturnType<typeof useChartStore.getState>["ui"]["selection"]>
  chart: ReturnType<typeof useChartStore.getState>["chart"]
  updateSection: ReturnType<typeof useChartStore.getState>["updateSection"]
  setSectionTimeSignature: ReturnType<typeof useChartStore.getState>["setSectionTimeSignature"]
  deleteSection: ReturnType<typeof useChartStore.getState>["deleteSection"]
  addSection: ReturnType<typeof useChartStore.getState>["addSection"]
  updateMeasure: ReturnType<typeof useChartStore.getState>["updateMeasure"]
  updateBeat: ReturnType<typeof useChartStore.getState>["updateBeat"]
  setBeatDivision: ReturnType<typeof useChartStore.getState>["setBeatDivision"]
  addMeasure: ReturnType<typeof useChartStore.getState>["addMeasure"]
  deleteMeasure: ReturnType<typeof useChartStore.getState>["deleteMeasure"]
}) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const fieldId = useId()
  const readOnly = useChartStore((s) => s.ui.readOnly)

  const section = chart.sections.find((s) => s.id === selection.sectionId)
  const measure = section?.measures.find((m) => m.id === selection.measureId)
  const beat = measure?.beats.find((b) => b.id === selection.beatId)
  const slot = beat?.slots.find((s) => s.id === selection.slotId)

  return (
    <div className="selection-props space-y-4">
      {/* Section editing */}
      {section && (
        <div className="section-props space-y-2">
          <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Section
          </Label>

          {/* Section name — editable input with preset quick-picks */}
          <div className="field-group space-y-1">
            <Label htmlFor={`${fieldId}-name`} className="field-label text-xs">Name</Label>
            <Input
              id={`${fieldId}-name`}
              className="field-input h-8 text-sm"
              value={section.name}
              onChange={(e) => updateSection(section.id, { name: e.target.value })}
              placeholder="Section name"
            />
            <div className="section-presets flex flex-wrap gap-1 pt-1">
              {SECTION_PRESETS.map((p) => (
                <button
                  key={p}
                  className={`section-preset-btn rounded px-1.5 py-0.5 text-[10px] transition-colors ${
                    section.name === p
                      ? "bg-brand text-brand-foreground"
                      : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  }`}
                  onClick={() => updateSection(section.id, { name: p })}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Rehearsal mark */}
          <div className="field-group space-y-1">
            <Label htmlFor={`${fieldId}-mark`} className="field-label text-xs">Rehearsal Mark</Label>
            <Input
              id={`${fieldId}-mark`}
              className="field-input h-8 text-sm"
              value={section.rehearsalMark ?? ""}
              onChange={(e) => updateSection(section.id, { rehearsalMark: e.target.value || undefined })}
              placeholder="e.g. A, B, C"
              maxLength={4}
            />
          </div>

          {/* Time Signature — when a specific bar is selected, use the
              bar-aware panel (change meter from that bar forward, or clear an
              override). With only the section selected, fall back to the
              section-wide picker. */}
          {selection.measureId ? (
            <div className="field-group space-y-1" role="group" aria-labelledby={`${fieldId}-bar-meter`}>
              <span id={`${fieldId}-bar-meter`} className="field-label text-xs">Time Signature</span>
              <TimePanel />
            </div>
          ) : (
            <div className="field-group space-y-1">
              <Label htmlFor={`${fieldId}-meter`} className="field-label text-xs">Time Signature</Label>
              <Select
                value={`${section.timeSignature.beats}/${section.timeSignature.beatUnit}`}
                onValueChange={(v) => {
                  const [b, u] = v.split("/").map(Number)
                  setSectionTimeSignature(section.id, b, u as 2 | 4 | 8 | 16)
                }}
              >
                <SelectTrigger id={`${fieldId}-meter`} className="field-select h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIME_SIGNATURES.map((ts) => (
                    <SelectItem key={ts.label} value={ts.label}>
                      {ts.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Navigation */}
          <div className="field-group space-y-1">
            <Label htmlFor={`${fieldId}-navigation`} className="field-label text-xs">Navigation</Label>
            <Select
              value={section.navigation?.type ?? "none"}
              onValueChange={(v) =>
                updateSection(section.id, {
                  navigation: v === "none" ? undefined : { type: v as any },
                })
              }
            >
              <SelectTrigger id={`${fieldId}-navigation`} className="field-select h-8 text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {NAVIGATION_TYPES.map((n) => (
                  <SelectItem key={n.type} value={n.type}>
                    {n.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Section actions */}
          <div className="section-actions flex gap-2 pt-1">
            <Button
              variant="outline"
              size="sm"
              className="btn-add-section-after flex-1"
              onClick={() => addSection()}
            >
              + Section
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="btn-delete-section flex-1 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={() => setShowDeleteConfirm(true)}
              disabled={chart.sections.length <= 1}
            >
              Delete
            </Button>
          </div>

          {/* Delete confirmation */}
          {showDeleteConfirm && (
            <ConfirmDialog
              title="Delete Section"
              message={`Are you sure you want to delete "${section.name}"? This will remove all measures and chords in this section. This action can be undone with Ctrl+Z.`}
              confirmLabel="Delete Section"
              onConfirm={() => {
                deleteSection(section.id)
                setShowDeleteConfirm(false)
              }}
              onCancel={() => setShowDeleteConfirm(false)}
            />
          )}
        </div>
      )}

      {/* Measure controls */}
      {measure && section && (
        <>
          <Separator />
          <div className="measure-props space-y-2">
            <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Measure
            </Label>

            <div className="field-group flex gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor={`${fieldId}-start-barline`} className="field-label text-xs">Start Barline</Label>
                <Select
                  value={measure.barlineStart}
                  onValueChange={(v) =>
                    updateMeasure(section.id, measure.id, { barlineStart: v as any })
                  }
                >
                  <SelectTrigger id={`${fieldId}-start-barline`} className="field-select h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(["single", "double", "repeatStart"] as const).map((b) => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 space-y-1">
                <Label htmlFor={`${fieldId}-end-barline`} className="field-label text-xs">End Barline</Label>
                <Select
                  value={measure.barlineEnd}
                  onValueChange={(v) =>
                    updateMeasure(section.id, measure.id, { barlineEnd: v as any })
                  }
                >
                  <SelectTrigger id={`${fieldId}-end-barline`} className="field-select h-8 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BARLINE_TYPES.map((b) => (
                      <SelectItem key={b} value={b}>{b}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {!readOnly && (
              <div className="field-group flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="add-measure-btn flex-1"
                  onClick={() => addMeasure(section.id)}
                >
                  + Measure
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="delete-measure-btn flex-1 text-destructive"
                  onClick={() => deleteMeasure(section.id, measure.id)}
                >
                  Delete
                </Button>
              </div>
            )}
          </div>
        </>
      )}

      {/* Beat controls */}
      {beat && section && measure && (
        <>
          <Separator />
          <div className="beat-props space-y-2">
            <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Beat
            </Label>

            <div className="field-group space-y-1">
              <span id={`${fieldId}-division-btns-label`} className="field-label text-xs">Division</span>
              <div role="group" aria-labelledby={`${fieldId}-division-btns-label`} className="division-btns flex flex-wrap gap-1">
                {(
                  [
                    ["6", "whole", "Whole note"],
                    ["5", "half", "Half note"],
                    ["4", "quarter", "Quarter note"],
                    ["3", "eighth", "Eighth note"],
                    ["2", "sixteenth", "Sixteenth note"],
                    ["1", "thirtySecond", "Thirty-second note"],
                  ] as const
                ).map(([key, div, label]) => (
                  <Button
                    key={div}
                    variant={beat.division === div ? "default" : "outline"}
                    size="sm"
                    className="division-btn h-7 w-9 text-xs"
                    aria-label={label}
                    aria-pressed={beat.division === div}
                    onClick={() => setBeatDivision(section.id, measure.id, beat.id, div)}
                    title={`${label} (key: ${key})`}
                  >
                    {key}
                  </Button>
                ))}
              </div>
            </div>

            <div className="field-group space-y-1">
              <Label htmlFor={`${fieldId}-dynamics`} className="field-label text-xs">Dynamics</Label>
              <Select
                value={beat.dynamics || "none"}
                onValueChange={(v) =>
                  updateBeat(section.id, measure.id, beat.id, {
                    dynamics: v === "none" ? undefined : v,
                  })
                }
              >
                <SelectTrigger id={`${fieldId}-dynamics`} className="field-select h-8 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {DYNAMICS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="field-group space-y-1">
              <Label htmlFor={`${fieldId}-lyrics`} className="field-label text-xs">Lyrics</Label>
              <Input
                id={`${fieldId}-lyrics`}
                className="field-input h-8 text-sm"
                value={beat.lyrics || ""}
                onChange={(e) =>
                  updateBeat(section.id, measure.id, beat.id, {
                    lyrics: e.target.value || undefined,
                  })
                }
                placeholder="Lyric syllable"
              />
            </div>
          </div>
        </>
      )}

      {/* Current chord display */}
      {slot && (
        <>
          <Separator />
          <div className="slot-props space-y-1">
            <Label className="section-label text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Slot
            </Label>
            <p className="chord-display text-lg font-petaluma-script">
              {slot.chord ? formatChord(slot.chord) : slot.nashvilleChord
                ? `${slot.nashvilleChord.degree}${slot.nashvilleChord.quality || ""}`
                : "—"}
            </p>
            <p className="slot-hint text-xs text-muted-foreground">
              Type a chord name or press Enter to edit
            </p>
          </div>
        </>
      )}
    </div>
  )
}

// ── Size Toggle (inline radio buttons) ─────────────────────────────────

function SizeToggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: RelativeSize
  onChange: (v: RelativeSize) => void
}) {
  const labelId = useId()
  return (
    <div className="field-group space-y-1">
      <span id={labelId} className="field-label text-xs">{label}</span>
      <div role="group" aria-labelledby={labelId} className="size-toggle flex gap-0.5 rounded-md border border-input p-0.5">
        {RELATIVE_SIZES.map((s) => (
          <button
            key={s.value}
            className={`size-toggle-btn flex-1 rounded-sm px-1 py-0.5 text-[10px] font-medium transition-colors ${
              value === s.value
                ? "bg-brand text-brand-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
            }`}
            onClick={() => onChange(s.value)}
            aria-label={s.label}
            aria-pressed={value === s.value}
          >
            {s.value.toUpperCase()}
          </button>
        ))}
      </div>
    </div>
  )
}
