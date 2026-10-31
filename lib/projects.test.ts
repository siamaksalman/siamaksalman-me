import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { createProject, createProjectSchema, updateProject } from "@/lib/projects"

const sqlMock = vi.mocked(sql)
const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)

const valid = { name: "GitAccord", description: "d", url: "https://gitaccord.siamaksalman.me/" }

const row = {
  id: "p1",
  name: "GitAccord",
  slug: "gitaccord",
  tagline: "t",
  description: "d",
  url: "https://gitaccord.siamaksalman.me/",
  image_url: "https://x.test/i.png",
  repo_url: null,
  sort_order: 0,
  published: true,
  seo_title: null,
  seo_description: null,
  seo_keywords: null,
}

beforeEach(() => {
  sqlMock.mockReset()
})

describe("createProjectSchema", () => {
  it("accepts a valid project", () => {
    expect(createProjectSchema.safeParse(valid).success).toBe(true)
  })

  it.each(["javascript:alert(1)", "ftp://x", "gitaccord.siamaksalman.me"])("rejects url %s", (url) => {
    expect(createProjectSchema.safeParse({ ...valid, url }).success).toBe(false)
  })

  it("rejects bad image_url, blank name and long seo_title", () => {
    expect(createProjectSchema.safeParse({ ...valid, image_url: "data:image/png;base64,AAAA" }).success).toBe(false)
    expect(createProjectSchema.safeParse({ ...valid, name: "   " }).success).toBe(false)
    expect(createProjectSchema.safeParse({ ...valid, seo_title: "x".repeat(61) }).success).toBe(false)
  })
})

describe("createProject", () => {
  it("inserts slug gitaccord when free", async () => {
    sqlMock.mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...row }])
    await createProject(createProjectSchema.parse(valid))
    expect(valuesOf(1)).toContain("gitaccord")
  })

  it("suffixes the slug when taken", async () => {
    sqlMock.mockResolvedValueOnce([{}]).mockResolvedValueOnce([]).mockResolvedValueOnce([{ ...row }])
    await createProject(createProjectSchema.parse(valid))
    expect(valuesOf(2)).toContain("gitaccord-2")
  })
})

describe("updateProject", () => {
  it("keeps other fields on a partial patch", async () => {
    sqlMock.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ ...row, published: false }])
    await updateProject("p1", { published: false })
    const values = valuesOf(1)
    expect(values).toContain("GitAccord")
    expect(values).toContain("https://gitaccord.siamaksalman.me/")
    expect(values).toContain(false)
  })

  it("clears a nullable field with null", async () => {
    sqlMock.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ ...row, image_url: null }])
    await updateProject("p1", { image_url: null })
    const values = valuesOf(1)
    expect(values).not.toContain("https://x.test/i.png")
    expect(values).toContain(null)
  })

  it("returns slug_taken when another project holds the slug", async () => {
    sqlMock.mockResolvedValueOnce([row]).mockResolvedValueOnce([{ id: "p2" }])
    expect(await updateProject("p1", { slug: "Other Slug" })).toBe("slug_taken")
  })

  it("returns null when the row is missing", async () => {
    sqlMock.mockResolvedValueOnce([])
    expect(await updateProject("nope", { published: true })).toBeNull()
  })
})
