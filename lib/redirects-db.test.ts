import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const sqlMock = vi.fn()
vi.mock("@/lib/db", () => ({ sql: (...args: unknown[]) => sqlMock(...args) }))

import { getEnabledRedirectMap, createRedirect } from "./redirects-db"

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
