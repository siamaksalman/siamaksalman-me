import { describe, expect, it } from "vitest"
import { normalizeSourcePath, resolveLocaleAlias, validateRedirectInput } from "@/lib/redirects"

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
