import { describe, expect, it } from "vitest"
import { isRedirectableSource, normalizeSourcePath, validateRedirectInput } from "@/lib/redirects"

describe("normalizeSourcePath", () => {
  it("strips query, lowercases, and trims trailing slash", () => {
    expect(normalizeSourcePath("/Old-Post/?a=1")).toBe("/old-post")
    expect(normalizeSourcePath("/x#frag")).toBe("/x")
    expect(normalizeSourcePath("old")).toBe("/old")
  })
  it("keeps root and rejects empty", () => {
    expect(normalizeSourcePath("/")).toBe("/")
    expect(normalizeSourcePath("")).toBeNull()
    expect(normalizeSourcePath("  ")).toBeNull()
    expect(normalizeSourcePath("?a=1")).toBeNull()
  })
})

describe("validateRedirectInput", () => {
  const base = { source_path: "/old", destination: "/new", permanent: true, enabled: true }
  it("accepts a valid input and normalizes source", () => {
    expect(validateRedirectInput({ ...base, source_path: "/Old/" })).toEqual({ ok: true, value: { ...base, match_prefix: false } })
    expect(validateRedirectInput({ ...base, destination: "https://example.com/a" }).ok).toBe(true)
  })
  it("rejects protocol-relative destinations", () => {
    expect(validateRedirectInput({ ...base, destination: "//evil.com" }).ok).toBe(false)
  })
  it("rejects javascript: destinations", () => {
    expect(validateRedirectInput({ ...base, destination: "javascript:alert(1)" }).ok).toBe(false)
  })
  it("rejects backslash and control characters in destinations", () => {
    expect(validateRedirectInput({ ...base, destination: "/\\evil.com" }).ok).toBe(false)
    expect(validateRedirectInput({ ...base, destination: "/\t/evil.com" }).ok).toBe(false)
    expect(validateRedirectInput({ ...base, destination: "/\n/evil.com" }).ok).toBe(false)
  })
  it("rejects empty values", () => {
    expect(validateRedirectInput({ ...base, destination: "" }).ok).toBe(false)
    expect(validateRedirectInput({ ...base, source_path: "" }).ok).toBe(false)
    expect(validateRedirectInput(null).ok).toBe(false)
  })
  it("rejects source equal to destination", () => {
    expect(validateRedirectInput({ ...base, source_path: "/a", destination: "/A/" }).ok).toBe(false)
  })
  it("accepts locale short codes as ordinary sources and destinations", () => {
    expect(validateRedirectInput({ ...base, source_path: "/zh", destination: "/zh-CN" })).toMatchObject({
      ok: true,
      value: { source_path: "/zh", destination: "/zh-CN" },
    })
    expect(validateRedirectInput({ ...base, destination: "/zh" })).toMatchObject({ ok: true, value: { destination: "/zh" } })
  })
  it("defaults match_prefix to false and coerces it", () => {
    expect(validateRedirectInput(base)).toMatchObject({ ok: true, value: { match_prefix: false } })
    expect(validateRedirectInput({ ...base, match_prefix: true })).toMatchObject({ ok: true, value: { match_prefix: true } })
  })
})

describe("validateRedirectInput prefix rows", () => {
  const prefix = { source_path: "/zh", destination: "/zh-CN", permanent: true, enabled: true, match_prefix: true }
  it("accepts a locale prefix row", () => {
    expect(validateRedirectInput(prefix)).toEqual({ ok: true, value: prefix })
  })
  it("strips trailing slashes from the destination", () => {
    expect(validateRedirectInput({ ...prefix, destination: "/zh-CN/" })).toMatchObject({ ok: true, value: { destination: "/zh-CN" } })
  })
  it("rejects absolute URL destinations", () => {
    const r = validateRedirectInput({ ...prefix, destination: "https://example.com/x" })
    expect(!r.ok && r.error).toMatch(/path/)
  })
  it("rejects a root source", () => {
    const r = validateRedirectInput({ ...prefix, source_path: "/", destination: "/home" })
    expect(!r.ok && r.error).toMatch(/root/i)
  })
  it("rejects destinations equal to or under the source (loop)", () => {
    for (const d of ["/zh", "/ZH/", "/zh/b"]) {
      const r = validateRedirectInput({ ...prefix, destination: d })
      expect(r.ok, d).toBe(false)
    }
    expect(!validateRedirectInput({ ...prefix, source_path: "/a", destination: "/a/b" }).ok).toBe(true)
    expect(validateRedirectInput({ ...prefix, source_path: "/a", destination: "/ab" }).ok).toBe(true)
  })
  it("rejects query strings and fragments in the destination", () => {
    expect(validateRedirectInput({ ...prefix, destination: "/zh-CN?a=1" }).ok).toBe(false)
    expect(validateRedirectInput({ ...prefix, destination: "/zh-CN#h" }).ok).toBe(false)
  })
  it("still applies isRedirectableSource", () => {
    expect(validateRedirectInput({ ...prefix, source_path: "/admin", destination: "/x" }).ok).toBe(false)
  })
  it("converts a same-host absolute destination to a path", () => {
    expect(validateRedirectInput({ ...prefix, destination: "http://localhost:3000/zh-CN" })).toMatchObject({
      ok: true,
      value: { destination: "/zh-CN" },
    })
  })
})

describe("normalizeSourcePath with URLs", () => {
  it("accepts a same-host URL and uses its pathname", () => {
    expect(normalizeSourcePath("http://localhost:3000/Old/?a=1#x")).toBe("/old")
    expect(normalizeSourcePath("http://www.localhost:3000/old")).toBe("/old")
  })
  it("rejects other hosts, protocol-relative and other schemes", () => {
    expect(normalizeSourcePath("https://evil.com/old")).toBeNull()
    expect(normalizeSourcePath("//localhost:3000/old")).toBeNull()
    expect(normalizeSourcePath("javascript:alert(1)")).toBeNull()
    expect(normalizeSourcePath("ftp://localhost:3000/old")).toBeNull()
  })
})

describe("isRedirectableSource", () => {
  it("accepts ordinary page paths", () => {
    expect(isRedirectableSource("/old-post").ok).toBe(true)
    expect(isRedirectableSource("/").ok).toBe(true)
    expect(isRedirectableSource("/posts/x").ok).toBe(true)
  })
  it("rejects paths the proxy never sees", () => {
    for (const p of ["/api/x", "/api", "/_next/static/a", "/_next/image", "/feed.xml", "/sitemap.xml", "/robots.txt", "/manifest.webmanifest", "/logo.png", "/a/b.JPG"]) {
      expect(isRedirectableSource(p).ok, p).toBe(false)
    }
    const r = isRedirectableSource("/logo.png")
    expect(!r.ok && r.error).toMatch(/file extension/)
  })
  it("rejects admin, login, recover and anything under them", () => {
    for (const p of ["/admin", "/Admin/redirects", "/login", "/login/x", "/recover", "/recover/abc"]) {
      expect(isRedirectableSource(p).ok, p).toBe(false)
    }
    expect(isRedirectableSource("/administrator").ok).toBe(true)
  })
})

describe("validateRedirectInput hardening", () => {
  const base = { source_path: "/old", destination: "/new", permanent: true, enabled: true }
  it("converts same-host absolute destinations to paths", () => {
    expect(validateRedirectInput({ ...base, destination: "http://localhost:3000/a?x=1#h" })).toMatchObject({
      ok: true,
      value: { destination: "/a?x=1#h" },
    })
    expect(validateRedirectInput({ ...base, destination: "http://www.localhost:3000/a" })).toMatchObject({
      ok: true,
      value: { destination: "/a" },
    })
  })
  it("detects self-loops through a same-host absolute destination", () => {
    expect(validateRedirectInput({ ...base, source_path: "/a", destination: "http://localhost:3000/a" }).ok).toBe(false)
  })
  it("rejects sources that can never fire", () => {
    expect(validateRedirectInput({ ...base, source_path: "/admin/x" }).ok).toBe(false)
    expect(validateRedirectInput({ ...base, source_path: "/pic.png" }).ok).toBe(false)
  })
  it("says the source must be a path on this site", () => {
    const r = validateRedirectInput({ ...base, source_path: "https://evil.com/x" })
    expect(!r.ok && r.error).toMatch(/path on this site/)
  })
  it("accepts a full same-host URL as source", () => {
    expect(validateRedirectInput({ ...base, source_path: "http://localhost:3000/Old?q=1" })).toEqual({ ok: true, value: { ...base, match_prefix: false } })
  })
})
