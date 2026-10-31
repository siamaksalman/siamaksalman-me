import { describe, expect, it } from "vitest"
import { buildArticleSchema, buildWebSiteSchema, toOgLocale } from "@/lib/seo"
import { hasOnlyLatinGlyphs } from "@/lib/og"
import type { Post } from "@/lib/types"

const BASE = "https://example.com"

const post: Post = {
  id: "1",
  title: "Scaling teams",
  slug: "scaling-teams",
  excerpt: "How to scale",
  content: "",
  published: true,
  seo_keywords: ["scaling", "teams"],
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-02-01T00:00:00Z",
}

describe("buildWebSiteSchema", () => {
  it("names the site and does not advertise a non-existent search endpoint", () => {
    const schema = buildWebSiteSchema(BASE)
    expect(schema.name).toBe("Siamak Salman")
    expect(schema).not.toHaveProperty("potentialAction")
    expect(schema.publisher).toEqual({ "@id": `${BASE}/#person` })
  })
})

describe("buildArticleSchema", () => {
  it("includes the generated OG image and links author to the site Person", () => {
    const schema = buildArticleSchema(post, null, BASE)
    expect(schema["@type"]).toBe("BlogPosting")
    expect(schema.image.url).toBe(`${BASE}/posts/scaling-teams/opengraph-image`)
    expect(schema.author["@id"]).toBe(`${BASE}/#person`)
    expect(schema.keywords).toBe("scaling, teams")
    expect(schema.dateModified).toBe(post.updated_at)
  })

  it("points the image at the localized route for translations", () => {
    const translation = { title: "Escalar equipos", excerpt: "x", seo_keywords: ["equipos"] } as never
    const schema = buildArticleSchema(post, translation, BASE, "es-ES")
    expect(schema.image.url).toBe(`${BASE}/es-ES/posts/scaling-teams/opengraph-image`)
    expect(schema.inLanguage).toBe("es-ES")
    expect(schema.keywords).toBe("equipos")
  })
})

describe("hasOnlyLatinGlyphs", () => {
  it("accepts accented Latin and punctuation, rejects CJK/Arabic", () => {
    expect(hasOnlyLatinGlyphs("Cómo escalar — “equipos”")).toBe(true)
    expect(hasOnlyLatinGlyphs("如何扩展团队")).toBe(false)
    expect(hasOnlyLatinGlyphs("كيف")).toBe(false)
  })
})

describe("toOgLocale", () => {
  it("converts BCP 47 locales to Open Graph format", () => {
    expect(toOgLocale("en")).toBe("en_US")
    expect(toOgLocale("pt-BR")).toBe("pt_BR")
  })
})
