import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const sqlMock = vi.fn()
vi.mock("@/lib/db", () => ({ sql: (...args: unknown[]) => sqlMock(...args) }))

import { getEnabledRedirectMap, createRedirect, findRedirectConflict } from "./redirects-db"

const row = (source: string, destination: string, permanent = true) => ({
  source_path: source,
  destination,
  permanent,
})

describe("redirects-db", () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    sqlMock.mockReset()
    // expire any cache left by a previous test
    vi.setSystemTime(new Date("2030-01-01T00:00:00Z"))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("returns enabled rows keyed by source_path", async () => {
    sqlMock.mockResolvedValueOnce([row("/old", "/new"), row("/tmp", "https://x.com", false)])
    const map = await getEnabledRedirectMap()
    expect(map.get("/old")).toEqual({ destination: "/new", permanent: true })
    expect(map.get("/tmp")).toEqual({ destination: "https://x.com", permanent: false })
    expect(map.size).toBe(2)
  })

  it("does not query again within 30s", async () => {
    vi.setSystemTime(new Date("2031-01-01T00:00:00Z"))
    sqlMock.mockResolvedValue([row("/a", "/b")])
    await getEnabledRedirectMap()
    vi.advanceTimersByTime(29_000)
    await getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(2_000)
    await getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(2)
  })

  it("queries again after createRedirect clears the cache", async () => {
    vi.setSystemTime(new Date("2032-01-01T00:00:00Z"))
    sqlMock.mockResolvedValueOnce([row("/a", "/b")])
    await getEnabledRedirectMap()
    sqlMock.mockResolvedValueOnce([{ id: "1", source_path: "/c", destination: "/d", permanent: true, enabled: true }])
    await createRedirect({ source_path: "/c", destination: "/d", permanent: true, enabled: true })
    sqlMock.mockResolvedValueOnce([row("/a", "/b"), row("/c", "/d")])
    const map = await getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(3)
    expect(map.size).toBe(2)
  })
})

describe("getEnabledRedirectMap failure handling", () => {
  let mod: typeof import("./redirects-db")
  let errorSpy: ReturnType<typeof vi.spyOn>
  beforeEach(async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2040-01-01T00:00:00Z"))
    sqlMock.mockReset()
    vi.resetModules()
    mod = await import("./redirects-db")
    errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
  })
  afterEach(() => {
    errorSpy.mockRestore()
    vi.useRealTimers()
  })

  it("caches an empty map for the TTL when the query fails, logging once", async () => {
    sqlMock.mockRejectedValue(new Error('relation "redirects" does not exist'))
    const a = await mod.getEnabledRedirectMap()
    expect(a).toBeInstanceOf(Map)
    expect(a.size).toBe(0)
    vi.advanceTimersByTime(10_000)
    await mod.getEnabledRedirectMap()
    await mod.getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(1)
    expect(errorSpy).toHaveBeenCalledTimes(1)
  })

  it("serves the last good map when a later refresh fails", async () => {
    sqlMock.mockResolvedValueOnce([row("/a", "/b")])
    await mod.getEnabledRedirectMap()
    vi.advanceTimersByTime(31_000)
    sqlMock.mockRejectedValueOnce(new Error("boom"))
    const map = await mod.getEnabledRedirectMap()
    expect(map.get("/a")).toEqual({ destination: "/b", permanent: true })
    await mod.getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(2)
  })

  it("times out a hanging query after ~1s and falls back", async () => {
    sqlMock.mockReturnValue(new Promise(() => {}))
    const p = mod.getEnabledRedirectMap()
    await vi.advanceTimersByTimeAsync(1000)
    const map = await p
    expect(map.size).toBe(0)
    expect(errorSpy).toHaveBeenCalledTimes(1)
    await mod.getEnabledRedirectMap()
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })
})

describe("findRedirectConflict", () => {
  const full = (id: string, source: string, destination: string, enabled = true) => ({
    id,
    source_path: source,
    destination,
    permanent: true,
    enabled,
  })
  it("flags a destination equal to an enabled source", async () => {
    sqlMock.mockResolvedValueOnce([full("1", "/b", "/c")])
    const r = await findRedirectConflict("/a", "/b")
    expect(r).toMatch(/\/b/)
  })
  it("ignores disabled rows and the row being edited", async () => {
    sqlMock.mockResolvedValueOnce([full("1", "/b", "/c", false), full("2", "/b", "/z")])
    expect(await findRedirectConflict("/a", "/b", "2")).toBeNull()
  })
  it("flags a source equal to an existing destination path", async () => {
    sqlMock.mockResolvedValueOnce([full("1", "/x", "/A/?q=1#h")])
    expect(await findRedirectConflict("/a", null)).toMatch(/\/a/)
  })
  it("returns null without conflicts", async () => {
    sqlMock.mockResolvedValueOnce([full("1", "/x", "https://ext.com/a")])
    expect(await findRedirectConflict("/a", "/q")).toBeNull()
  })
})
