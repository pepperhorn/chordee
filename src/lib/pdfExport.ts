import { PDFDocument, rgb, StandardFonts, PDFName, PDFString, PDFArray } from "pdf-lib"
import QRCode from "qrcode"
import { PRINT_BRAND_CENTER, PRINT_QR_SIZE, type PdfPages } from "./pdfPages"

// ── Paper sizes in PostScript points (1pt = 1/72 inch) ─────────────────

export const PAPER_SIZES_PT = {
  a4: { width: 595.28, height: 841.89 },
  letter: { width: 612, height: 792 },
  legal: { width: 612, height: 1008 },
} as const

export type PaperSize = keyof typeof PAPER_SIZES_PT
export type Orientation = "portrait" | "landscape"

export interface PdfExportOptions {
  title: string
  composer?: string
  /** Optional override for the QR target URL. When omitted, the QR points
   *  at the chordee.app home page. Pass a /c/<code> URL to make the QR
   *  open the specific chart this PDF was exported from. */
  qrUrl?: string
  /** Optional human-readable label shown below the QR (e.g. "View chart").
   *  Defaults to the chordee.app brand line. */
  qrCaption?: string
}

export function paperDimsPt(size: PaperSize, orient: Orientation) {
  const base = PAPER_SIZES_PT[size]
  return orient === "portrait"
    ? { width: base.width, height: base.height }
    : { width: base.height, height: base.width }
}

// ── Font embedding ─────────────────────────────────────────────────────

const FONT_URLS = [
  { name: "Petaluma", url: "/fonts/Petaluma.woff2" },
  { name: "PetalumaScript", url: "/fonts/PetalumaScript.woff2" },
  { name: "PetalumaText", url: "/fonts/PetalumaText.woff2" },
  { name: "Bravura", url: "/fonts/Bravura.woff2" },
  { name: "BravuraText", url: "/fonts/BravuraText.woff2" },
] as const

export async function loadPdfLayoutFonts() {
  await Promise.allSettled(FONT_URLS.map(({ name }) => document.fonts.load(`16px "${name}"`, "A0\uE030")))
  await document.fonts.ready
}

let fontFaceCssCache: string | null = null

async function getFontFaceCss(): Promise<string> {
  if (fontFaceCssCache) return fontFaceCssCache
  const parts = await Promise.all(FONT_URLS.map(async ({ name, url }) => {
    const response = await fetch(url)
    if (!response.ok) throw new Error(`Font fetch returned ${response.status}: ${name}`)
    const blob = await response.blob()
    if (await blob.slice(0, 4).text() !== "wOF2") throw new Error(`Invalid PDF font: ${name}`)
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(blob)
    })
    return `@font-face{font-family:"${name}";src:url(${dataUrl}) format("woff2");font-display:block;}`
  })).catch(() => {
    throw new Error("PDF notation fonts could not be loaded. Reconnect and try downloading again.")
  })
  fontFaceCssCache = parts.join("\n")
  return fontFaceCssCache
}

// ── SVG → PNG rasterization ────────────────────────────────────────────

async function svgStringToPngBytes(
  svgString: string,
  widthPt: number,
  heightPt: number,
  pixelRatio: number,
): Promise<Uint8Array> {
  const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = (e) => reject(e)
      i.src = url
    })

    const canvas = document.createElement("canvas")
    canvas.width = Math.round(widthPt * pixelRatio)
    canvas.height = Math.round(heightPt * pixelRatio)
    const ctx = canvas.getContext("2d")
    if (!ctx) throw new Error("Canvas 2D context unavailable")
    ctx.fillStyle = "white"
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)

    return await new Promise<Uint8Array>((resolve, reject) => {
      canvas.toBlob(async (b) => {
        if (!b) return reject(new Error("toBlob returned null"))
        const buf = await b.arrayBuffer()
        resolve(new Uint8Array(buf))
      }, "image/png")
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ── Overlay assets (logo + QR) ─────────────────────────────────────────

async function fetchPngBytes(url: string): Promise<Uint8Array> {
  const resp = await fetch(url)
  const buf = await resp.arrayBuffer()
  return new Uint8Array(buf)
}

async function generateChordeeQrBytes(url: string): Promise<Uint8Array> {
  // Render QR to a PNG data URL at modest resolution then extract bytes.
  const dataUrl = await QRCode.toDataURL(url, {
    width: 200,
    margin: 0,
    color: { dark: "#000000ff", light: "#ffffffff" },
    errorCorrectionLevel: "M",
  })
  const base64 = dataUrl.split(",")[1] ?? ""
  const bin = atob(base64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

// ── Public entry point ────────────────────────────────────────────────

export interface ExportResult {
  bytes: Uint8Array
  pageCount: number
}

export async function exportChartToPdf({ pages, opts }: {
  pages: PdfPages
  opts: PdfExportOptions
}): Promise<ExportResult> {
  const { width: paperWidthPt, height: paperHeightPt, margin: marginPt } = pages
  const fontFaceCss = await getFontFaceCss()

  const pdfDoc = await PDFDocument.create()
  pdfDoc.setTitle(opts.title || "Chord Chart")
  if (opts.composer) pdfDoc.setAuthor(opts.composer)
  pdfDoc.setCreator("chordee")
  pdfDoc.setProducer("chordee (pdf-lib)")
  pdfDoc.setCreationDate(new Date())

  // Brand overlay assets (logo, QR, link font) — loaded once for the doc.
  const CHORDEE_URL = "https://chordee.app"
  // QR target: prefer the per-chart share URL when the caller passed one
  // so scanning the printed page opens this specific chart, not the brand
  // home page. Falls back to chordee.app for unsigned-in / unsharable
  // exports.
  const qrTargetUrl = opts.qrUrl || CHORDEE_URL
  const helveticaFont = await pdfDoc.embedFont(StandardFonts.Helvetica)
  let logoPng: import("pdf-lib").PDFImage | null = null
  let qrPng: import("pdf-lib").PDFImage | null = null
  try {
    const [logoBytes, qrBytes] = await Promise.all([
      fetchPngBytes("/CHORDEE.png"),
      generateChordeeQrBytes(qrTargetUrl),
    ])
    logoPng = await pdfDoc.embedPng(logoBytes)
    qrPng = await pdfDoc.embedPng(qrBytes)
  } catch (e) {
    // Logo/QR are non-essential; continue without if anything fails.
    console.warn("Failed to load brand overlay assets:", e)
  }

  const pixelRatio = 3

  for (const artwork of pages.artwork) {
    const svg = artwork.cloneNode(true) as SVGSVGElement
    const style = document.createElementNS(svg.namespaceURI, "style")
    style.textContent = fontFaceCss
    svg.prepend(style)
    const svgString = new XMLSerializer().serializeToString(svg)

    const pngBytes = await svgStringToPngBytes(
      svgString,
      paperWidthPt,
      paperHeightPt,
      pixelRatio,
    )
    const pngImage = await pdfDoc.embedPng(pngBytes)
    const pdfPage = pdfDoc.addPage([paperWidthPt, paperHeightPt])
    pdfPage.drawImage(pngImage, {
      x: 0,
      y: 0,
      width: paperWidthPt,
      height: paperHeightPt,
    })

    // ── Brand overlay: logo + clickable chordee.app + QR ──────────────
    // NOTE: pdf-lib uses a bottom-up coordinate system (y=0 at bottom).
    //
    // Footer strip sits inside the printable area.
    const linkLabel = "Created at chordee.app"
    const linkFontSize = 9
    const logoHeight = 10
    const gap = 4
    const brandCenterY = marginPt + PRINT_BRAND_CENTER

    // Measure widths (logo aspect ratio ~5:1 like the 200x40 source)
    const logoWidth = logoPng ? (logoPng.width / logoPng.height) * logoHeight : 0
    const labelWidth = helveticaFont.widthOfTextAtSize(linkLabel, linkFontSize)
    const separatorWidth = helveticaFont.widthOfTextAtSize(" · ", linkFontSize)
    const groupWidth = logoWidth + (logoWidth > 0 ? gap : 0) + separatorWidth + labelWidth
    const groupX = (paperWidthPt - groupWidth) / 2

    if (logoPng) {
      pdfPage.drawImage(logoPng, {
        x: groupX,
        y: brandCenterY - logoHeight / 2,
        width: logoWidth,
        height: logoHeight,
      })
    }

    const sepX = groupX + logoWidth + (logoWidth > 0 ? gap : 0)
    pdfPage.drawText(" · ", {
      x: sepX,
      y: brandCenterY - linkFontSize / 2 + 1,
      size: linkFontSize,
      font: helveticaFont,
      color: rgb(0.35, 0.35, 0.35),
    })

    const labelX = sepX + separatorWidth
    pdfPage.drawText(linkLabel, {
      x: labelX,
      y: brandCenterY - linkFontSize / 2 + 1,
      size: linkFontSize,
      font: helveticaFont,
      color: rgb(0.1, 0.3, 0.7),
    })

    // Clickable URI annotation over the link label text
    const linkRect = [
      labelX - 1,
      brandCenterY - linkFontSize / 2 - 1,
      labelX + labelWidth + 1,
      brandCenterY + linkFontSize / 2 + 2,
    ]
    const linkAnnot = pdfDoc.context.obj({
      Type: "Annot",
      Subtype: "Link",
      Rect: linkRect,
      Border: [0, 0, 0],
      A: {
        Type: "Action",
        S: "URI",
        URI: PDFString.of(CHORDEE_URL),
      },
    })
    const existing = pdfPage.node.get(PDFName.of("Annots"))
    if (existing instanceof PDFArray) {
      existing.push(linkAnnot)
    } else {
      pdfPage.node.set(
        PDFName.of("Annots"),
        pdfDoc.context.obj([linkAnnot]),
      )
    }

    // QR code — bottom-right corner, inside margin
    if (qrPng) {
      const qrSize = PRINT_QR_SIZE
      pdfPage.drawImage(qrPng, {
        x: paperWidthPt - marginPt - qrSize,
        y: marginPt + 10,
        width: qrSize,
        height: qrSize,
      })
      // Label below the QR — defaults to brand, swapped to a chart-specific
      // caption when the caller wired qrUrl/qrCaption to a /c/<code> link.
      const qrLabel = opts.qrCaption || "chordee.app"
      const qrLabelW = helveticaFont.widthOfTextAtSize(qrLabel, 7)
      pdfPage.drawText(qrLabel, {
        x: paperWidthPt - marginPt - Math.max(qrLabelW, (qrSize + qrLabelW) / 2),
        y: marginPt + 2,
        size: 7,
        font: helveticaFont,
        color: rgb(0.35, 0.35, 0.35),
      })
    }
  }

  const bytes = await pdfDoc.save()
  return { bytes, pageCount: pages.artwork.length }
}
