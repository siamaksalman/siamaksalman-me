import { describe, expect, it, vi } from "vitest"
import { resolveRedirect } from "@/lib/redirect-response"

const map = (entries: Record<string, { destination: string; permanent: boolean }>) => async () =>
  new Map(Object.entries(entries))

describe("resolveRedirect", () => {
  it("redirects locale aliases with 308 and preserves the query, without touching the DB", async () => {
    const lookup = vi.fn(map({}))
    expect(await resolveRedirect("/zh/posts/x", "?y=1", lookup)).toEqual({
      location: "/zh-CN/posts/x?y=1",
      status: 308,
    })
    expect(lookup).not.toHaveBeenCalled()
  })

  it("uses 308 for permanent and 307 for temporary DB redirects", async () => {
    const lookup = map({
      "/old": { destination: "/new", permanent: true },
      "/tmp": { destination: "/other", permanent: false },
    })
    expect(await resolveRedirect("/Old/", "", lookup)).toEqual({ location: "/new", status: 308 })
    expect(await resolveRedirect("/tmp", "?a=1", lookup)).toEqual({ location: "/other?a=1", status: 307 })
  })

  it("merges queries without duplicating keys; destination params win", async () => {
    const lookup = map({ "/old": { destination: "/new?a=1&b=2", permanent: true } })
    const r = await resolveRedirect("/old", "?a=9&c=3", lookup)
    expect(r?.location).toBe("/new?a=1&b=2&c=3")
  })

  it("supports absolute destinations", async () => {
    const lookup = map({ "/out": { destination: "https://example.com/x", permanent: true } })
    expect(await resolveRedirect("/out", "?q=1", lookup)).toEqual({
      location: "https://example.com/x?q=1",
      status: 308,
    })
  })

  it("fails open when the lookup rejects", async () => {
    expect(await resolveRedirect("/old", "", () => Promise.reject(new Error("db down")))).toBeNull()
  })

  it("returns null when nothing matches", async () => {
    expect(await resolveRedirect("/nothing", "", map({}))).toBeNull()
  })

  it("percent-decodes the pathname before matching", async () => {
    const lookup = map({ "/café": { destination: "/new", permanent: true } })
    expect(await resolveRedirect("/caf%C3%A9", "", lookup)).toEqual({ location: "/new", status: 308 })
  })

  it("falls back to the raw pathname when decoding fails", async () => {
    const lookup = map({ "/bad%zz": { destination: "/new", permanent: true } })
    expect(await resolveRedirect("/bad%zz", "", lookup)).toEqual({ location: "/new", status: 308 })
  })
})
