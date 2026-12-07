import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { UseAuthReturn } from "../auth/useAuth"
import { resolveShortcode, type Visibility } from "../cloudShare"
import { SAMPLE_CHART } from "../sampleChart"
import type { ChordChart } from "../schema"
import { useChartStore } from "../store"
import { createEmptyChart } from "../utils"
import { factoryLibraryPlugin } from "./factoryLibraryPlugin"
import { ACTION_KINDS } from "./librarySchema"
import { publicLibraryPlugin } from "./publicLibraryPlugin"
import { userLibraryPlugin } from "./userLibraryPlugin"

const signedOut: UseAuthReturn = {
  user: null,
  token: null,
  isLoggedIn: false,
  isLoading: false,
  isNewUser: false,
  setIsNewUser: vi.fn(),
  requestOtp: vi.fn(),
  verifyOtp: vi.fn(),
  updateProfile: vi.fn(),
  logout: vi.fn(),
}
const ownerId = "fixture-owner"
const auth: UseAuthReturn = {
  ...signedOut,
  isLoggedIn: true,
  user: { id: ownerId, email: "owner@example.invalid" },
  token: "fixture-session",
}
const selected = createEmptyChart()
selected.meta.title = "Selected chart"
const active = createEmptyChart()
active.meta.title = "Open editor chart"
const catalogueRow = {
  id: "selected-save",
  external_id: selected.meta.id,
  name: selected.meta.title,
  date_updated: "2026-12-06T00:00:00Z",
  forked_from: null,
  app_user: { first_name: " Public ", last_name: " Author ", email: "account@example.invalid" },
}
const sourceRow = { id: catalogueRow.id, external_id: catalogueRow.external_id, payload: selected }
const list = (...rows: unknown[]) => Response.json({ data: rows })
const fetchMock = vi.fn<typeof fetch>()
const showToast = vi.fn()
const setChart = vi.fn((chart: ChordChart) => useChartStore.getState().openLocalDocument(chart))
const ctx = { auth, showToast, setChart }

beforeEach(() => {
  fetchMock.mockReset().mockRejectedValue(new Error("Unexpected fixture request"))
  vi.stubGlobal("fetch", fetchMock)
  showToast.mockClear()
  setChart.mockClear()
  useChartStore.getState().openSharedDocument(active, {
    readOnly: true,
    canFork: true,
    activeShare: { code: "ActiveFixture", visibility: "link_view", ownerId: "another-fixture", source: "owned" },
  })
})

afterEach(() => vi.unstubAllGlobals())

function expectEditorUnchanged(before: ReturnType<typeof useChartStore.getState>) {
  const after = useChartStore.getState()
  expect(setChart).not.toHaveBeenCalled()
  expect(after.chart).toBe(before.chart)
  expect(after.history).toBe(before.history)
  expect(after.historyIndex).toBe(before.historyIndex)
  expect(after.ui).toBe(before.ui)
}

function writeMethods() {
  return fetchMock.mock.calls.flatMap(([, options]) =>
    options?.method && options.method !== "GET" ? [options.method] : [],
  )
}

async function communityItem() {
  fetchMock.mockResolvedValueOnce(list(catalogueRow))
  const [community] = await publicLibraryPlugin.fetchCollections({ auth })
  return community.items[0]
}

describe("Community Library catalogue", () => {
  it("requests only display names and never displays the account email field", async () => {
    fetchMock.mockResolvedValueOnce(list(
      catalogueRow,
      { ...catalogueRow, id: "no-public-name", app_user: { first_name: " ", email: "account@example.invalid" } },
      { ...catalogueRow, id: "unexpanded-author", app_user: "author-id" },
    ))
    const [collection] = await publicLibraryPlugin.fetchCollections({ auth: signedOut })
    const fields = new URL(String(fetchMock.mock.calls[0][0])).searchParams.get("fields")?.split(",")
    expect(fields?.filter((field) => field.startsWith("app_user."))).toEqual([
      "app_user.first_name", "app_user.last_name",
    ])
    expect(collection.items.map((item) => item.card.subtitle)).toEqual([
      "by Public Author", "by Community member", "by Community member",
    ])
    expect(JSON.stringify(collection)).not.toContain("@example.invalid")
  })

  it("returns an empty catalogue only for a successful empty list", async () => {
    fetchMock.mockResolvedValueOnce(list())
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(Response.json({ data: null }))
      .mockRejectedValueOnce(new TypeError("Fixture offline"))
    const load = () => publicLibraryPlugin.fetchCollections({ auth: signedOut })
    await expect(load()).resolves.toEqual([])
    await expect(load()).rejects.toThrow("Couldn't load Community charts (403)")
    await expect(load()).rejects.toThrow("Couldn't read the Community catalogue")
    await expect(load()).rejects.toThrow("Fixture offline")
    expect(writeMethods()).toEqual([])
  })
})

describe("Community Library fork", () => {
  it.each([
    ["missing source", () => list(), "unavailable"],
    ["denied source", () => new Response(null, { status: 403 }), "Couldn't load"],
    ["missing payload", () => list({ ...sourceRow, payload: null }), "invalid chart data"],
    ["malformed chart", () => list({ ...sourceRow, payload: { version: "unexpected" } }), "invalid chart data"],
    ["wrong save row", () => list({ ...sourceRow, id: "different-save" }), "unavailable"],
    ["wrong chart payload", () => list({ ...sourceRow, payload: active }), "invalid chart data"],
  ] as const)("does not write or replace the editor after %s", async (_case, response, message) => {
    const item = await communityItem()
    const before = useChartStore.getState()
    fetchMock.mockResolvedValueOnce(response())
    await expect(publicLibraryPlugin.onActivate(item, item.actions[1], ctx)).rejects.toThrow(message)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(writeMethods()).toEqual([])
    expect(showToast).not.toHaveBeenCalled()
    expectEditorUnchanged(before)
  })

  it("does not fetch or write when signed out", async () => {
    const item = await communityItem()
    const before = useChartStore.getState()
    await expect(publicLibraryPlugin.onActivate(item, item.actions[1], { ...ctx, auth: signedOut })).rejects.toThrow("Sign in")
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(writeMethods()).toEqual([])
    expectEditorUnchanged(before)
  })

  it("does not open either document if the selected chart cannot load or save", async () => {
    const item = await communityItem()
    const before = useChartStore.getState()
    const fork = () => publicLibraryPlugin.onActivate(item, item.actions[1], ctx)
    fetchMock.mockRejectedValueOnce(new TypeError("Fixture offline"))
    await expect(fork()).rejects.toThrow("Fixture offline")
    expect(writeMethods()).toEqual([])
    fetchMock.mockResolvedValueOnce(list(sourceRow)).mockResolvedValueOnce(new Response(null, { status: 503 }))
    await expect(fork()).rejects.toThrow("Fork failed: 503")
    expect(writeMethods()).toEqual(["POST"])
    expect(showToast).not.toHaveBeenCalled()
    expectEditorUnchanged(before)
  })

  it("queries the selected save and opens only the new private copy after POST succeeds", async () => {
    const item = await communityItem()
    const before = useChartStore.getState()
    fetchMock.mockResolvedValueOnce(list(sourceRow))
    const saving = Promise.withResolvers<Response>()
    const postStarted = Promise.withResolvers<void>()
    fetchMock.mockImplementationOnce(() => {
      postStarted.resolve()
      return saving.promise
    })
    const result = publicLibraryPlugin.onActivate(item, item.actions[1], ctx)
    await postStarted.promise
    expectEditorUnchanged(before)
    expect(showToast).not.toHaveBeenCalled()
    const query = new URL(String(fetchMock.mock.calls[1][0])).searchParams
    expect(Object.fromEntries(query)).toMatchObject({
      "filter[id][_eq]": catalogueRow.id,
      "filter[external_id][_eq]": selected.meta.id,
      "filter[visibility][_eq]": "public",
      "filter[status][_eq]": "published",
    })
    const body = JSON.parse(String(fetchMock.mock.calls[2][1]?.body))
    expect(body).toMatchObject({
      app_user: ownerId,
      visibility: "private",
      forked_from: selected.meta.id,
      payload: { meta: { title: "Selected chart (copy)" }, sections: selected.sections },
    })
    expect(body.external_id).toBe(body.payload.meta.id)
    expect([selected.meta.id, active.meta.id]).not.toContain(body.external_id)
    saving.resolve(new Response(null, { status: 201 }))
    await result
    expect(writeMethods()).toEqual(["POST"])
    expect(setChart).toHaveBeenCalledExactlyOnceWith(body.payload)
    const after = useChartStore.getState()
    expect(after.chart).toEqual(body.payload)
    expect(after.history).toHaveLength(1)
    expect(after.ui).toMatchObject({ activeShare: null, readOnly: false, canFork: false })
    expect(showToast).toHaveBeenCalledWith('Forked as "Selected chart (copy)"', "info")
  })
})

describe("Your Library revocation", () => {
  const ownerRow = { ...sourceRow, name: selected.meta.title, date_updated: catalogueRow.date_updated, app_user: ownerId }

  it("confirms the private save, removes the share action on refresh, and no longer resolves for a non-owner", async () => {
    useChartStore.getState().openLocalDocument(active)
    useChartStore.getState().updateMeta({ title: "Unsaved editor work" })
    let visibility: Visibility = "public"
    fetchMock.mockResolvedValueOnce(list({ ...ownerRow, visibility }))
      .mockResolvedValueOnce(list(ownerRow))
      .mockImplementationOnce(async (input, init) => {
        const url = new URL(String(input))
        expect(url.pathname).toBe(`/items/app_user_saves/${ownerRow.id}`)
        expect(new Headers(init?.headers).get("Authorization")).toBe(`Bearer ${auth.token}`)
        expect(init?.body).toBe('{"visibility":"private"}')
        visibility = "private"
        return Response.json({ data: { id: ownerRow.id, visibility } })
      })
    const [original] = await userLibraryPlugin.fetchCollections({ auth })
    const item = original.items[0]
    expect(item.actions[1]).toMatchObject({ kind: ACTION_KINDS.MAKE_PRIVATE, label: "Make private" })
    const before = useChartStore.getState()
    await userLibraryPlugin.onActivate(item, item.actions[1], ctx)
    const lookup = new URL(String(fetchMock.mock.calls[1][0])).searchParams
    expect(Object.fromEntries(lookup)).toMatchObject({
      "filter[app_user][_eq]": ownerRow.app_user,
      "filter[app_slug][_eq]": "chordee",
      "filter[kind][_eq]": "chart",
      "filter[external_id][_eq]": selected.meta.id,
    })
    expect(showToast).toHaveBeenCalledExactlyOnceWith('Made "Selected chart" private.', "info")
    expectEditorUnchanged(before)

    fetchMock.mockResolvedValueOnce(list({ ...ownerRow, visibility }))
    const [refreshed] = await userLibraryPlugin.fetchCollections({ auth })
    expect(refreshed.items[0].card.meta).toEqual(["Private"])
    expect(refreshed.items[0].card.badges).toEqual([])
    expect(refreshed.items[0].actions.map((action) => action.kind)).toEqual([ACTION_KINDS.LOAD_CHART])

    fetchMock.mockResolvedValueOnce(list({ id: "fixture-shortcode", chart_external_id: selected.meta.id }))
      .mockResolvedValueOnce(list({ ...ownerRow, visibility }))
    await expect(resolveShortcode({ code: "FixtureLink", userId: "fixture-viewer", token: null })).resolves.toBeNull()
    expect(writeMethods()).toEqual(["PATCH"])
  })

  it("does not announce or apply an unconfirmed revocation to the editor or its card", async () => {
    fetchMock.mockResolvedValueOnce(list({ ...ownerRow, visibility: "link_view" }))
      .mockResolvedValueOnce(list(ownerRow))
      .mockResolvedValueOnce(Response.json({ data: { id: ownerRow.id, visibility: "link_view" } }))
    const [saved] = await userLibraryPlugin.fetchCollections({ auth })
    const item = saved.items[0]
    const before = useChartStore.getState()
    await expect(userLibraryPlugin.onActivate(item, item.actions[1], ctx)).rejects.toThrow("Couldn't confirm")
    expect(item.card.badges).toEqual(["Shared"])
    expect(showToast).not.toHaveBeenCalled()
    expectEditorUnchanged(before)
    expect(writeMethods()).toEqual(["PATCH"])
  })
})

describe("ordinary Library opens", () => {
  it("opens Community, owned, and sample charts without cloud writes", async () => {
    const item = await communityItem()
    fetchMock.mockResolvedValueOnce(list(sourceRow))
    await publicLibraryPlugin.onActivate(item, undefined, ctx)
    expect(setChart).toHaveBeenCalledExactlyOnceWith(selected)
    expect(useChartStore.getState().ui.activeShare).toBeNull()

    fetchMock.mockResolvedValueOnce(list({ ...catalogueRow, visibility: "private" }))
      .mockResolvedValueOnce(list(sourceRow))
    const [owned] = await userLibraryPlugin.fetchCollections({ auth })
    await userLibraryPlugin.onActivate(owned.items[0], undefined, ctx)
    expect(setChart).toHaveBeenCalledTimes(2)

    const [samples] = await factoryLibraryPlugin.fetchCollections({ auth })
    const sample = samples.items[0]
    await factoryLibraryPlugin.onActivate(sample, undefined, ctx)
    expect(setChart).toHaveBeenCalledTimes(3)
    expect(useChartStore.getState().chart.meta.id).not.toBe(sample.payload?.meta.id)
    expect(writeMethods()).toEqual([])
  })

  it("opens distinct editable sample copies without native UUIDs or network requests", async () => {
    const seedId = SAMPLE_CHART.meta.id
    vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) })
    const localCtx = { ...ctx, auth: signedOut }
    const [samples] = await factoryLibraryPlugin.fetchCollections(localCtx)
    const sample = samples.items[0]
    const open = () => factoryLibraryPlugin.onActivate(sample, sample.actions[0], localCtx)

    await open()
    const first = useChartStore.getState().chart.meta.id
    expect(useChartStore.getState().ui).toMatchObject({ readOnly: false, activeShare: null })
    useChartStore.getState().updateMeta({ title: "Edited copy" })
    expect(useChartStore.getState().chart.meta.title).toBe("Edited copy")

    await open()
    const second = useChartStore.getState().chart.meta.id
    const v4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(first).toMatch(v4)
    expect(second).toMatch(v4)
    expect(new Set([seedId, first, second]).size).toBe(3)
    expect(SAMPLE_CHART.meta.id).toBe(seedId)
    expect(sample.payload?.meta.id).toBe(seedId)
    expect(useChartStore.getState().chart.meta.title).toBe(SAMPLE_CHART.meta.title)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
