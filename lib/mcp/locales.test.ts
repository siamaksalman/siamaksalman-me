import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { normalizeLocale, supportedLocaleList, translationSlug } from "@/lib/mcp/locales"

describe("normalizeLocale", () => {
  it.each([
    ["es", "es-ES"],
    ["es-ES", "es-ES"],
    ["ES-es", "es-ES"],
    ["pt_br", "pt-BR"],
    [" ar ", "ar-SA"],
    ["ja", "ja-JP"],
  ])("maps %j to %j", (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected)
  })

  it.each([["xx"], [""], ["   "], ["es-MX"], ["english"], ["en"]])("returns null for %j", (input) => {
    expect(normalizeLocale(input)).toBeNull()
  })
})

describe("supportedLocaleList", () => {
  it("lists every translation locale with its short code, excluding the base language", () => {
    const list = supportedLocaleList()
    expect(list).toContain("es-ES (es)")
    expect(list.split(", ")).not.toContain("en")
    expect(list).toContain("ko-KR (ko)")
  })
})

describe("translationSlug", () => {
  const base = { baseSlug: "my-post", locale: "es-ES" }

  it("slugifies a Latin-script translated title", () => {
    expect(translationSlug({ ...base, title: "Mi Artículo Genial" })).toBe("mi-articulo-genial")
  })

  it("prefers a supplied slug and normalizes it", () => {
    expect(translationSlug({ ...base, title: "Ignored", slug: "Mi Slug!" })).toBe("mi-slug")
  })

  it.each([
    ["ar-SA", "مرحبا بالعالم", "my-post-ar"],
    ["zh-CN", "你好世界", "my-post-zh"],
    ["ja-JP", "こんにちは", "my-post-ja"],
    ["ko-KR", "안녕하세요", "my-post-ko"],
  ])("falls back to <base>-<lang> for non-Latin title (%s)", (locale, title, expected) => {
    expect(translationSlug({ baseSlug: "my-post", locale, title })).toBe(expected)
  })

  it("falls back when a supplied slug is entirely non-Latin", () => {
    expect(translationSlug({ baseSlug: "my-post", locale: "ar-SA", title: "مرحبا", slug: "مرحبا" })).toBe("my-post-ar")
  })

  it("falls back when the title is only punctuation", () => {
    expect(translationSlug({ ...base, title: "???" })).toBe("my-post-es")
  })
})
