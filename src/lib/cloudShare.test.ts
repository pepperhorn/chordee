import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createOwnedShortcode, shareUrl } from "./cloudShare"
import { createEmptyChart } from "./utils"

const chart = createEmptyChart()
const ownerId = "fixture-owner"
const opts = { chart, ownerId, token: "fixture-session", visibility: "link_view" } as const
const save = { id: "fixture-save", app_user: ownerId, external_id: chart.meta.id }
const shortcode = { id: "fixture-shortcode", code: "Fixture123", visibility_at_create: "link_view" }

function ownedSave() {
  return Response.json({ data: [save] })
}

function visibilityConfirmed() {
  return Response.json({ data: { id: save.id, visibility: opts.visibility } })
}

const fetchMock = vi.fn<typeof fetch>()
beforeEach(() => {
  fetchMock.mockReset().mockRejectedValue(new Error("Unexpected fixture request"))
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

function requests() {
  return fetchMock.mock.calls.map(([input, options]) => [
    options?.method ?? "GET",
    new URL(String(input)).pathname.split("/").slice(2).join("/"),
  ])
}

describe("owned link creation (Share and PDF)", () => {
  it.each([
    ["missing save", Response.json({ data: [] }), "find this chart"],
    ["lookup denied", new Response(null, { status: 403 }), "look up your saved chart"],
    ["wrong owner in result", Response.json({ data: [{ ...save, app_user: "another-fixture" }] }), "find this chart"],
    ["wrong chart in result", Response.json({ data: [{ ...save, external_id: "different-chart" }] }), "find this chart"],
  ])("does not write after %s", async (_case, response, message) => {
    fetchMock.mockResolvedValueOnce(response)
    await expect(createOwnedShortcode(opts)).rejects.toThrow(message)
    expect(requests()).toEqual([["GET", "app_user_saves"]])
  })

  it.each([
    ["denied visibility update", new Response(null, { status: 403 }), "update chart visibility (403)"],
    ["wrong visibility", Response.json({ data: { id: save.id, visibility: "private" } }), "confirm the chart visibility"],
    ["wrong row", Response.json({ data: { id: "different-save", visibility: opts.visibility } }), "confirm the chart visibility"],
    ["missing confirmation", new Response(null, { status: 204 }), "confirm the chart visibility"],
  ])("does not read or write shortcodes after %s", async (_case, response, message) => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(response)
    await expect(createOwnedShortcode(opts)).rejects.toThrow(message)
    expect(requests()).toEqual([["GET", "app_user_saves"], ["PATCH", `app_user_saves/${save.id}`]])
  })

  it.each([
    ["denied lookup", new Response(null, { status: 403 })],
    ["unexpected lookup response", Response.json({ data: null })],
  ])("does not create a duplicate shortcode after %s", async (_case, response) => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(visibilityConfirmed())
      .mockResolvedValueOnce(response)
    await expect(createOwnedShortcode(opts)).rejects.toThrow("Chart visibility was updated, but the share link couldn't be confirmed")
    expect(requests()).toEqual([
      ["GET", "app_user_saves"], ["PATCH", `app_user_saves/${save.id}`], ["GET", "shortcoder"],
    ])
  })

  it("does not return the existing link after the shortcode PATCH is denied", async () => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(visibilityConfirmed())
      .mockResolvedValueOnce(Response.json({ data: [{ ...shortcode, visibility_at_create: "public" }] }))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
    await expect(createOwnedShortcode(opts)).rejects.toThrow("Shortcode update failed (403)")
    expect(requests().slice(2)).toEqual([["GET", "shortcoder"], ["PATCH", `shortcoder/${shortcode.id}`]])
  })

  it("does not return a new link after the shortcode POST fails", async () => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(visibilityConfirmed())
      .mockResolvedValueOnce(Response.json({ data: [] }))
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
    await expect(createOwnedShortcode(opts)).rejects.toThrow("Shortcode create failed (503)")
    expect(requests().slice(2)).toEqual([["GET", "shortcoder"], ["POST", "shortcoder"]])
  })

  it.each(["link_view", "public"])("keeps an existing link (previously %s) after successful sharing", async (previous) => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(visibilityConfirmed())
      .mockResolvedValueOnce(Response.json({ data: [{ ...shortcode, visibility_at_create: previous }] }))
    if (previous !== opts.visibility) fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }))
    expect(shareUrl(await createOwnedShortcode(opts))).toBe(`https://chordee.app/c/${shortcode.code}`)
    expect(fetchMock).toHaveBeenCalledTimes(previous === opts.visibility ? 3 : 4)
  })

  it("retries a shortcode collision and returns the accepted link format", async () => {
    fetchMock.mockResolvedValueOnce(ownedSave()).mockResolvedValueOnce(visibilityConfirmed())
      .mockResolvedValueOnce(Response.json({ data: [] }))
      .mockResolvedValueOnce(new Response(null, { status: 409 }))
      .mockResolvedValueOnce(new Response(null, { status: 201 }))
    const code = await createOwnedShortcode(opts)
    const body = fetchMock.mock.calls[4][1]?.body
    expect(JSON.parse(String(body))).toMatchObject({ code, chart_external_id: chart.meta.id })
    expect(shareUrl(code)).toMatch(/^https:\/\/chordee\.app\/c\/[a-z0-9]{10}$/i)
  })
})
