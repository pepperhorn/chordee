import { forkChart } from "../cloudShare"
import { ChordChartSchema } from "../schema"
import { ACTION_KINDS, createCardView, getFieldValue, gradientFor } from "./librarySchema"
import type { LibraryCollection, LibraryItem } from "./librarySchema"
import type { LibraryPlugin } from "./registry"

const PLUGIN_ID = "public"
const SAVES_BASE = "https://apps.pepperhorn.com/items/app_user_saves"

interface PublicSave {
  id: string
  external_id: string
  name: string
  date_updated: string
  forked_from: string | null
  app_user: { first_name?: string | null; last_name?: string | null } | string | null
}

function ownerLabel(row: PublicSave): string {
  const u = row.app_user
  if (!u || typeof u === "string") return "Community member"
  return [u.first_name?.trim(), u.last_name?.trim()].filter(Boolean).join(" ") || "Community member"
}

export const publicLibraryPlugin: LibraryPlugin = {
  id: PLUGIN_ID,
  label: "Community",
  sort: 30,

  async fetchCollections(ctx): Promise<LibraryCollection[]> {
    const params = new URLSearchParams({
      "filter[app_slug][_eq]": "chordee",
      "filter[kind][_eq]": "chart",
      "filter[visibility][_eq]": "public",
      "filter[status][_eq]": "published",
      sort: "-date_updated",
      fields: "id,external_id,name,date_updated,forked_from,app_user.first_name,app_user.last_name",
      limit: "50",
    })
    const headers: HeadersInit = ctx.auth.token
      ? { Authorization: `Bearer ${ctx.auth.token}` }
      : {}
    const res = await fetch(`${SAVES_BASE}?${params}`, { headers })
    if (!res.ok) throw new Error(`Couldn't load Community charts (${res.status}).`)
    const json = await res.json()
    if (!Array.isArray(json?.data)) throw new Error("Couldn't read the Community catalogue.")
    const rows: PublicSave[] = json.data
    if (rows.length === 0) return []

    const items: LibraryItem[] = rows.map((row) => {
      const owner = ownerLabel(row)
      return {
        id: `${PLUGIN_ID}/${row.id}`,
        pluginId: PLUGIN_ID,
        collectionId: "public-charts",
        kind: "chart",
        title: row.name,
        fields: [
          { id: "external_id", type: "text", value: row.external_id },
          { id: "save_id", type: "text", value: row.id },
        ],
        card: createCardView({
          title: row.name,
          subtitle: `by ${owner}`,
          cover: gradientFor(row.name),
          meta: [`Updated ${new Date(row.date_updated).toLocaleDateString()}`],
          badges: row.forked_from ? ["Public", "Fork"] : ["Public"],
        }),
        actions: [
          { id: "load", label: "Open", kind: ACTION_KINDS.LOAD_CHART },
          { id: "fork", label: "Fork to my account", kind: ACTION_KINDS.FORK_INTO_LIBRARY },
        ],
      }
    })
    return [
      {
        id: "public-charts",
        pluginId: PLUGIN_ID,
        label: "Community charts",
        description: "Public charts shared by other PepperHorn users.",
        itemKind: "chart",
        items,
      },
    ]
  },

  async onActivate(item, action, ctx) {
    const { auth, setChart, showToast } = ctx
    if (action?.kind === ACTION_KINDS.FORK_INTO_LIBRARY) {
      if (!auth.isLoggedIn || !auth.user || !auth.token) {
        throw new Error("Sign in to fork a Community chart.")
      }
      const chart = await loadPublicChart(item, auth.token)
      const copy = await forkChart(chart, auth.user.id, auth.token)
      setChart(copy)
      showToast?.(`Forked as "${copy.meta.title}"`, "info")
      return
    }
    setChart(await loadPublicChart(item, auth.token))
    showToast?.(`Opened "${item.title}"`, "info")
  },
}

async function loadPublicChart(item: LibraryItem, token: string | null) {
  const saveId = getFieldValue(item, "save_id", "")
  const externalId = getFieldValue(item, "external_id", "")
  if (!saveId || !externalId) throw new Error("This Community chart is unavailable.")
  const params = new URLSearchParams({
    "filter[id][_eq]": saveId,
    "filter[app_slug][_eq]": "chordee",
    "filter[kind][_eq]": "chart",
    "filter[external_id][_eq]": externalId,
    "filter[visibility][_eq]": "public",
    "filter[status][_eq]": "published",
    limit: "1",
    fields: "id,external_id,payload",
  })
  const headers = token ? { Authorization: `Bearer ${token}` } : undefined
  const res = await fetch(`${SAVES_BASE}?${params}`, { headers })
  if (!res.ok) throw new Error(`Couldn't load the Community chart (${res.status}).`)
  const json = await res.json().catch(() => null)
  const row = Array.isArray(json?.data) ? json.data[0] : null
  if (row?.id !== saveId || row.external_id !== externalId) {
    throw new Error("This Community chart is unavailable.")
  }
  const chart = ChordChartSchema.safeParse(row.payload)
  if (!chart.success || chart.data.meta.id !== externalId) {
    throw new Error("This Community chart has invalid chart data.")
  }
  return chart.data
}
