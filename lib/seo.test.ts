import { describe, expect, it } from "vitest"
import {
  buildArticleSchema,
  buildBreadcrumbTrail,
  buildProjectListSchema,
  buildProjectSchema,
  buildWebSiteSchema,
  toOgLocale,
} from "@/lib/seo"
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
    expect(schema.image.url).toBe(`${BASE}/posts/scaling-teams/opengraph-image.png`)
    expect(schema.author["@id"]).toBe(`${BASE}/#person`)
    expect(schema.keywords).toBe("scaling, teams")
    expect(schema.dateModified).toBe(post.updated_at)
  })

  it("points the image at the localized route for translations", () => {
    const translation = { title: "Escalar equipos", excerpt: "x", seo_keywords: ["equipos"] } as never
    const schema = buildArticleSchema(post, translation, BASE, "es-ES")
    expect(schema.image.url).toBe(`${BASE}/es-ES/posts/scaling-teams/opengraph-image.png`)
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

const project = {
  name: "Crow",
  slug: "crow",
  tagline: "A tagline",
  description: "# Desc",
  url: "https://crow.example.com",
  image_url: null,
  repo_url: null,
  seo_description: null,
  updated_at: "2026-03-01T00:00:00Z",
}

describe("buildProjectSchema", () => {
  it("builds a SoftwareApplication linked to the Person, omitting unset image and repo", () => {
    const schema = buildProjectSchema(project, BASE)
    expect(schema["@type"]).toBe("SoftwareApplication")
    expect(schema["@id"]).toBe(`${BASE}/projects/crow/#project`)
    expect(schema.author).toEqual({ "@id": `${BASE}/#person` })
    expect(schema.mainEntityOfPage).toBe(`${BASE}/projects/crow/`)
    expect(schema.applicationCategory).toBe("WebApplication")
    expect(schema.dateModified).toBe(project.updated_at)
    expect(schema).not.toHaveProperty("image")
    expect(schema).not.toHaveProperty("codeRepository")
  })

  it("falls back to tagline when seo_description is empty and prefers it when set", () => {
    expect(buildProjectSchema(project, BASE).description).toBe("A tagline")
    expect(buildProjectSchema({ ...project, seo_description: "SEO" }, BASE).description).toBe("SEO")
  })

  it("includes image and codeRepository when set", () => {
    const schema = buildProjectSchema(
      { ...project, image_url: "https://img.example.com/a.png", repo_url: "https://github.com/x/y" },
      BASE,
    )
    expect(schema.image).toBe("https://img.example.com/a.png")
    expect(schema.codeRepository).toBe("https://github.com/x/y")
  })
})

describe("buildBreadcrumbTrail", () => {
  it("numbers positions from 1", () => {
    const trail = buildBreadcrumbTrail([
      { name: "Home", url: BASE },
      { name: "Projects", url: `${BASE}/projects/` },
      { name: "Crow", url: `${BASE}/projects/crow/` },
    ])
    expect(trail["@type"]).toBe("BreadcrumbList")
    expect(trail.itemListElement.map((i) => i.position)).toEqual([1, 2, 3])
    expect(trail.itemListElement[2]).toMatchObject({ name: "Crow", item: `${BASE}/projects/crow/` })
  })
})

describe("buildProjectListSchema", () => {
  it("builds a CollectionPage with positions 1..n", () => {
    const schema = buildProjectListSchema([project, { ...project, name: "B", slug: "b" }], BASE)
    expect(schema["@type"]).toBe("CollectionPage")
    expect(schema.url).toBe(`${BASE}/projects/`)
    expect(schema.mainEntity.itemListElement.map((i) => i.position)).toEqual([1, 2])
    expect(schema.mainEntity.itemListElement[1]).toMatchObject({
      "@type": "ListItem",
      url: `${BASE}/projects/b/`,
      name: "B",
    })
  })
})

describe("buildPostIndexSchema", () => {
  it("lists every post in order with absolute URLs", async () => {
    const { buildPostIndexSchema } = await import("@/lib/seo")
    const schema = buildPostIndexSchema(
      [
        { title: "B", slug: "b" },
        { title: "A", slug: "a" },
      ],
      "https://x.test",
    )
    expect(schema.url).toBe("https://x.test/posts/")
    expect(schema.mainEntity.itemListElement.map((i) => i.url)).toEqual([
      "https://x.test/posts/b/",
      "https://x.test/posts/a/",
    ])
  })
})
