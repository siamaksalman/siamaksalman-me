import { describe, expect, it } from "vitest"
import { resolveRedirect } from "@/lib/redirect-response"

type Entry = { destination: string; permanent: boolean; match_prefix?: boolean }
const map = (entries: Record<string, Entry>) => async () =>
  new Map(Object.entries(entries).map(([k, v]) => [k, { match_prefix: false, ...v }]))

describe("resolveRedirect", () => {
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

  describe("prefix rows", () => {
    const zh = { "/zh": { destination: "/zh-CN", permanent: true, match_prefix: true } }
    it("matches the source itself, nested paths (keeping query) and trailing slash", async () => {
      expect(await resolveRedirect("/zh", "", map(zh))).toEqual({ location: "/zh-CN", status: 308 })
      expect(await resolveRedirect("/zh/", "", map(zh))).toEqual({ location: "/zh-CN", status: 308 })
      expect(await resolveRedirect("/zh/posts/x", "?y=1", map(zh))).toEqual({ location: "/zh-CN/posts/x?y=1", status: 308 })
    })
    it("does not match other segments sharing the prefix text", async () => {
      expect(await resolveRedirect("/zh-CN", "", map(zh))).toBeNull()
      expect(await resolveRedirect("/zh-CN/posts/x", "", map(zh))).toBeNull()
      expect(await resolveRedirect("/zhx", "", map(zh))).toBeNull()
    })
    it("preserves the case of the remainder while matching case-insensitively", async () => {
      expect(await resolveRedirect("/ZH/Posts/My-Post", "", map(zh))).toEqual({ location: "/zh-CN/Posts/My-Post", status: 308 })
    })
    it("keeps the remainder percent-encoded", async () => {
      expect((await resolveRedirect("/zh/caf%C3%A9", "", map(zh)))?.location).toBe("/zh-CN/caf%C3%A9")
    })
    it("exact rows beat prefix rows", async () => {
      const lookup = map({ ...zh, "/zh/special": { destination: "/elsewhere", permanent: false } })
      expect(await resolveRedirect("/zh/special", "", lookup)).toEqual({ location: "/elsewhere", status: 307 })
      expect(await resolveRedirect("/zh/other", "", lookup)).toEqual({ location: "/zh-CN/other", status: 308 })
    })
    it("the longest prefix wins", async () => {
      const lookup = map({
        ...zh,
        "/zh/blog": { destination: "/news", permanent: false, match_prefix: true },
      })
      expect(await resolveRedirect("/zh/blog/a/b", "", lookup)).toEqual({ location: "/news/a/b", status: 307 })
      expect(await resolveRedirect("/zh/blogger", "", lookup)).toEqual({ location: "/zh-CN/blogger", status: 308 })
    })
    it("a non-prefix row never matches subpaths", async () => {
      const lookup = map({ "/zh": { destination: "/zh-CN", permanent: true } })
      expect(await resolveRedirect("/zh/posts/x", "", lookup)).toBeNull()
    })
    it("tolerates a destination with a trailing slash and a root destination", async () => {
      const lookup = map({ "/a": { destination: "/b/", permanent: true, match_prefix: true }, "/r": { destination: "/", permanent: true, match_prefix: true } })
      expect((await resolveRedirect("/a/x", "", lookup))?.location).toBe("/b/x")
      expect((await resolveRedirect("/r", "", lookup))?.location).toBe("/")
      expect((await resolveRedirect("/r/x", "", lookup))?.location).toBe("/x")
    })
    it("does not follow a second hop", async () => {
      const lookup = map({ ...zh, "/zh-cn": { destination: "/elsewhere", permanent: true } })
      expect((await resolveRedirect("/zh/x", "", lookup))?.location).toBe("/zh-CN/x")
    })
    it("fails open on lookup failure and returns null with an empty map", async () => {
      expect(await resolveRedirect("/zh/x", "", () => Promise.reject(new Error("db")))).toBeNull()
      expect(await resolveRedirect("/zh/x", "", map({}))).toBeNull()
    })
    it("collapses empty segments in the remainder", async () => {
      expect((await resolveRedirect("/zh//evil.com", "", map(zh)))?.location).toBe("/zh-CN/evil.com")
    })
    it("never produces a protocol-relative or backslash location from a root-destination prefix row", async () => {
      const lookup = map({ "/old": { destination: "/", permanent: true, match_prefix: true } })
      const expectedNull = ["/old/\\evil.com", "/old/%5Cevil.com", "/old/%5C%5Cevil.com"]
      for (const p of ["/old//evil.com", "/old///evil.com", "/old/%2F%2Fevil.com", ...expectedNull]) {
        const r = await resolveRedirect(p, "", lookup)
        if (expectedNull.includes(p)) {
          expect(r, p).toBeNull()
          continue
        }
        expect(r, p).not.toBeNull()
        expect(r!.location, p).toMatch(/^\/(?:[^/\\]|$)/)
        expect(new URL(r!.location, "https://site.test/").origin, p).toBe("https://site.test")
      }
      expect((await resolveRedirect("/old//evil.com", "", lookup))?.location).toBe("/evil.com")
      expect((await resolveRedirect("/old/ok/path", "", lookup))?.location).toBe("/ok/path")
    })
    it("rejects dot segments in the remainder", async () => {
      expect(await resolveRedirect("/zh/..%2F..%2Fadmin", "", map(zh))).toBeNull()
      expect(await resolveRedirect("/zh/%2e%2e/admin", "", map(zh))).toBeNull()
      expect(await resolveRedirect("/zh/a/./b", "", map(zh))).toBeNull()
    })
    it("re-encodes the remainder when raw and decoded segments do not line up", async () => {
      const lookup = map({ "/a": { destination: "/b", permanent: true, match_prefix: true } })
      expect((await resolveRedirect("/a%2Fb/c/%2F", "", lookup))?.location).toBe("/b/b/c")
    })
  })
})
