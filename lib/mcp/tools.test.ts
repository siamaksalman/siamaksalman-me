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
const UUID = "123e4567-e89b-12d3-a456-426614174000"

beforeEach(() => {
  sqlMock.mockReset()
  insertPostMock.mockReset()
})

describe("input schemas", () => {
  it("create_post trims, rejects blank title, and defaults published to false", () => {
    const schema = z.object(createPostShape)
    expect(schema.parse({ title: "  Hi  ", content: "body" })).toMatchObject({ title: "Hi", published: false })
    expect(schema.safeParse({ title: "   ", content: "body" }).success).toBe(false)
    expect(schema.safeParse({ title: "Hi", content: "" }).success).toBe(false)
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
    const result = await createPost({ title: "Hello", content: "body", published: false })
    expect(insertPostMock).toHaveBeenCalledWith(expect.objectContaining({ title: "Hello", published: false }))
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
    expect(valuesOf(0)).toEqual([null, null, null, true, UUID])
    expect(JSON.parse(textOf(result)).published).toBe(true)
  })

  it("allows clearing the excerpt with an empty string", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID }])
    await updatePost({ id: UUID, excerpt: "" })
    expect(valuesOf(0)).toEqual([null, null, "", null, UUID])
  })

  it("returns an error when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await updatePost({ id: UUID, title: "x" })
    expect(result.isError).toBe(true)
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

  it("registers the five v1 tools", () => {
    expect([...capture().keys()].sort()).toEqual(["add_translation", "create_post", "list_languages", "list_posts", "update_post"])
  })

  it("turns thrown errors into a generic isError result without leaking internals", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    insertPostMock.mockRejectedValue(new Error("connection string postgres://secret@host"))
    const result = await capture().get("create_post")!({ title: "t", content: "c", published: false })
    expect(result.isError).toBe(true)
    expect(textOf(result)).not.toContain("secret")
  })
})
