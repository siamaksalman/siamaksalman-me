import { describe, expect, it } from "vitest"
import { isRedirectableSource, normalizeSourcePath, resolveLocaleAlias, validateRedirectInput } from "@/lib/redirects"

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

describe("resolveLocaleAlias", () => {
  it("maps short codes to locales", () => {
    expect(resolveLocaleAlias("/zh")).toBe("/zh-CN")
    expect(resolveLocaleAlias("/ZH/posts/x")).toBe("/zh-CN/posts/x")
  })
  it("returns null when no alias applies", () => {
    expect(resolveLocaleAlias("/zh-CN")).toBeNull()
    expect(resolveLocaleAlias("/en")).toBeNull()
    expect(resolveLocaleAlias("/posts/x")).toBeNull()
  })
})

describe("validateRedirectInput", () => {
  const base = { source_path: "/old", destination: "/new", permanent: true, enabled: true }
  it("accepts a valid input and normalizes source", () => {
    expect(validateRedirectInput({ ...base, source_path: "/Old/" })).toEqual({ ok: true, value: base })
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
  it("rejects sources handled by locale alias", () => {
    expect(validateRedirectInput({ ...base, source_path: "/zh" }).ok).toBe(false)
    expect(validateRedirectInput({ ...base, source_path: "/zh/posts/x" }).ok).toBe(false)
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
  it("rewrites alias destinations to the locale target", () => {
    expect(validateRedirectInput({ ...base, destination: "/zh" })).toMatchObject({ ok: true, value: { destination: "/zh-CN" } })
    expect(validateRedirectInput({ ...base, destination: "/ZH/posts/x/?a=1#h" })).toMatchObject({
      ok: true,
      value: { destination: "/zh-CN/posts/x?a=1#h" },
    })
  })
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
    expect(validateRedirectInput({ ...base, source_path: "http://localhost:3000/Old?q=1" })).toEqual({ ok: true, value: base })
  })
})
