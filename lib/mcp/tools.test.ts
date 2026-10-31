import { beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/posts", async () => {
  const actual = await vi.importActual<typeof import("@/lib/posts")>("@/lib/posts")
  return { ...actual, insertPost: vi.fn() }
})

import { sql } from "@/lib/db"
import { insertPost } from "@/lib/posts"
import {
  addTranslation,
  addTranslationShape,
  createPost,
  createPostShape,
  getPost,
  getPostShape,
  listLanguages,
  listPosts,
  listPostsShape,
  registerTools,
  updatePost,
  updatePostShape,
} from "@/lib/mcp/tools"

const sqlMock = vi.mocked(sql)
const insertPostMock = vi.mocked(insertPost)

const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)
const textOf = (result: { content: { text: string }[] }) => result.content[0].text
const seo = { seo_title: "Hello", seo_description: "A greeting.", seo_keywords: ["a", "b", "c"] }
const UUID = "123e4567-e89b-12d3-a456-426614174000"

beforeEach(() => {
  sqlMock.mockReset()
  insertPostMock.mockReset()
})

describe("input schemas", () => {
  it("create_post trims, rejects blank title, and defaults published to false", () => {
    const schema = z.object(createPostShape)
    expect(schema.parse({ title: "  Hi  ", content: "body", ...seo })).toMatchObject({ title: "Hi", published: false })
    expect(schema.safeParse({ title: "   ", content: "body", ...seo }).success).toBe(false)
    expect(schema.safeParse({ title: "Hi", content: "", ...seo }).success).toBe(false)
  })

  it("create_post requires SEO fields and enforces length limits", () => {
    const schema = z.object(createPostShape)
    const base = { title: "Hi", content: "body" }
    expect(schema.safeParse(base).success).toBe(false)
    expect(schema.safeParse({ ...base, ...seo }).success).toBe(true)
    expect(schema.safeParse({ ...base, ...seo, seo_title: "x".repeat(61) }).success).toBe(false)
    expect(schema.safeParse({ ...base, ...seo, seo_description: "x".repeat(161) }).success).toBe(false)
    expect(schema.safeParse({ ...base, ...seo, seo_keywords: ["only", "two"] }).success).toBe(false)
  })

  it("add_translation requires a UUID post_id", () => {
    const schema = z.object(addTranslationShape)
    const base = { locale_code: "es", title: "t", content: "c" }
    expect(schema.safeParse({ ...base, post_id: "not-a-uuid" }).success).toBe(false)
    expect(schema.safeParse({ ...base, post_id: UUID }).success).toBe(true)
  })

  it("update_post requires a UUID id", () => {
    expect(z.object(updatePostShape).safeParse({ id: "1", title: "x" }).success).toBe(false)
  })

  it("update_post accepts a slug but rejects a blank one", () => {
    const schema = z.object(updatePostShape)
    expect(schema.safeParse({ id: UUID, slug: "new-url" }).success).toBe(true)
    expect(schema.safeParse({ id: UUID, slug: "   " }).success).toBe(false)
  })

  it("get_post requires a UUID id", () => {
    const schema = z.object(getPostShape)
    expect(schema.safeParse({ id: "1" }).success).toBe(false)
    expect(schema.safeParse({ id: UUID }).success).toBe(true)
  })

  it("list_posts bounds limit to 1..100", () => {
    const schema = z.object(listPostsShape)
    expect(schema.safeParse({ limit: 0 }).success).toBe(false)
    expect(schema.safeParse({ limit: 101 }).success).toBe(false)
    expect(schema.safeParse({ limit: 100 }).success).toBe(true)
    expect(schema.safeParse({}).success).toBe(true)
  })
})

describe("createPost", () => {
  it("creates a draft by default and returns id/slug/published", async () => {
    insertPostMock.mockResolvedValue({ id: UUID, slug: "hello", published: false } as never)
    const result = await createPost({ title: "Hello", content: "body", published: false, ...seo })
    expect(insertPostMock).toHaveBeenCalledWith(expect.objectContaining({ title: "Hello", published: false, ...seo }))
    expect(JSON.parse(textOf(result))).toEqual({ id: UUID, slug: "hello", published: false })
    expect(result.isError).toBeUndefined()
  })
})

describe("addTranslation", () => {
  const args = { post_id: UUID, locale_code: "es", title: "Mi Artículo", content: "contenido" }

  it("normalizes the short code, derives a slug, and upserts", async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: UUID, slug: "my-post" }])
      .mockResolvedValueOnce([{ id: "t1", post_id: UUID, locale_code: "es-ES", slug: "mi-articulo" }])

    const result = await addTranslation(args)

    expect(result.isError).toBeUndefined()
    expect(valuesOf(1)).toContain("es-ES")
    expect(valuesOf(1)).toContain("mi-articulo")
    expect(JSON.parse(textOf(result)).locale_code).toBe("es-ES")
  })

  it("uses <base>-<lang> for an Arabic title with no slug", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, slug: "my-post" }]).mockResolvedValueOnce([{ id: "t1" }])
    await addTranslation({ ...args, locale_code: "ar", title: "مرحبا" })
    expect(valuesOf(1)).toContain("my-post-ar")
  })

  it.each([["en"], ["EN"], [" en "]])("rejects the base language %j and points to update_post", async (locale) => {
    const result = await addTranslation({ ...args, locale_code: locale })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("update_post")
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("rejects an unsupported locale and lists valid ones without touching the DB", async () => {
    const result = await addTranslation({ ...args, locale_code: "xx" })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("es-ES (es)")
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("returns a clear error when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await addTranslation(args)
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain(UUID)
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })
})

describe("updatePost", () => {
  it("errors when no fields are provided", async () => {
    const result = await updatePost({ id: UUID })
    expect(result.isError).toBe(true)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("passes null for omitted fields so they are preserved (publish-only)", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, slug: "s", title: "T", published: true }])
    const result = await updatePost({ id: UUID, published: true })
    expect(String(sqlMock.mock.calls[0][0])).toContain("COALESCE")
    expect(valuesOf(0)).toEqual([null, null, null, true, null, null, null, null, null, UUID])
    expect(JSON.parse(textOf(result)).published).toBe(true)
  })

  it("updates SEO fields alone", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID }])
    const result = await updatePost({ id: UUID, seo_title: "New", seo_keywords: ["a", "b", "c"] })
    expect(result.isError).toBeUndefined()
    expect(valuesOf(0)).toEqual([null, null, null, null, null, "New", null, ["a", "b", "c"], null, UUID])
  })

  it("allows clearing the excerpt with an empty string", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID }])
    await updatePost({ id: UUID, excerpt: "" })
    expect(valuesOf(0)).toEqual([null, null, "", null, null, null, null, null, null, UUID])
  })

  it("returns an error when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await updatePost({ id: UUID, title: "x" })
    expect(result.isError).toBe(true)
  })

  it("normalizes a new slug, checks it is free for other posts, then updates", async () => {
    sqlMock.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: UUID, slug: "my-new-url", title: "T", published: false }])
    const result = await updatePost({ id: UUID, slug: "  My New URL!  " })
    expect(String(sqlMock.mock.calls[0][0])).toContain("id <>")
    expect(valuesOf(0)).toEqual(["my-new-url", UUID])
    expect(valuesOf(1)).toEqual([null, null, null, null, "my-new-url", null, null, null, null, UUID])
    expect(JSON.parse(textOf(result)).slug).toBe("my-new-url")
  })

  it("refuses a slug already used by another post without updating", async () => {
    sqlMock.mockResolvedValueOnce([{ "?column?": 1 }])
    const result = await updatePost({ id: UUID, slug: "taken" })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("taken")
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })

  it("refuses a slug with no letters or numbers", async () => {
    const result = await updatePost({ id: UUID, slug: "!!!" })
    expect(result.isError).toBe(true)
    expect(sqlMock).not.toHaveBeenCalled()
  })
})

describe("getPost", () => {
  it("returns the full post with its translations", async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: UUID, title: "T", slug: "t", content: "body", excerpt: "", published: true }])
      .mockResolvedValueOnce([{ locale_code: "es-ES", title: "Tt", slug: "tt", content: "cuerpo" }])
    const result = await getPost({ id: UUID })
    expect(result.isError).toBeUndefined()
    expect(valuesOf(0)).toEqual([UUID])
    expect(valuesOf(1)).toEqual([UUID])
    expect(JSON.parse(textOf(result))).toMatchObject({
      id: UUID,
      content: "body",
      translations: [{ locale_code: "es-ES", content: "cuerpo" }],
    })
  })

  it("returns an empty translations list when there are none", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID }]).mockResolvedValueOnce([])
    expect(JSON.parse(textOf(await getPost({ id: UUID }))).translations).toEqual([])
  })

  it("returns an error without a second query when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await getPost({ id: UUID })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain(UUID)
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })
})

describe("listPosts", () => {
  it("defaults to limit 50 with no published filter", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, locales: ["es-ES"] }])
    const result = await listPosts({})
    expect(valuesOf(0)).toEqual([null, null, 50])
    expect(JSON.parse(textOf(result))).toEqual([{ id: UUID, locales: ["es-ES"] }])
  })

  it("passes the published filter and limit through", async () => {
    sqlMock.mockResolvedValueOnce([])
    await listPosts({ published: false, limit: 5 })
    expect(valuesOf(0)).toEqual([false, false, 5])
  })
})

describe("listLanguages", () => {
  it("returns code, locale and name for translation languages, excluding the base language", async () => {
    const languages = JSON.parse(textOf(await listLanguages()))
    expect(languages).toContainEqual({ code: "es", locale: "es-ES", name: "Español" })
    expect(languages.map((l: { code: string }) => l.code)).not.toContain("en")
    expect(languages).toHaveLength(9)
  })
})

describe("registerTools", () => {
  function capture() {
    const tools = new Map<string, (args: unknown) => Promise<{ content: { text: string }[]; isError?: boolean }>>()
    const server = { registerTool: vi.fn((name: string, _config: unknown, handler: never) => void tools.set(name, handler)) }
    registerTools(server as never)
    return tools
  }

  it("registers the tool set", () => {
    expect([...capture().keys()].sort()).toEqual([
      "add_translation",
      "create_post",
      "create_project",
      "get_post",
      "get_project",
      "list_languages",
      "list_posts",
      "list_projects",
      "update_post",
      "update_project",
    ])
  })

  it("turns thrown errors into a generic isError result without leaking internals", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    insertPostMock.mockRejectedValue(new Error("connection string postgres://secret@host"))
    const result = await capture().get("create_post")!({ title: "t", content: "c", published: false })
    expect(result.isError).toBe(true)
    expect(textOf(result)).not.toContain("secret")
  })
})
