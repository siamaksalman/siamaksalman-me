import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { createProject, createProjectSchema, updateProject, updateProjectSchema } from "@/lib/projects"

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
    expect(createProjectSchema.safeParse({ ...valid, description: " \n\t " }).success).toBe(false)
    expect(updateProjectSchema.safeParse({ description: "   " }).success).toBe(false)
    expect(createProjectSchema.safeParse({ ...valid, seo_title: "x".repeat(61) }).success).toBe(false)
  })
})

describe("slug validation", () => {
  it("rejects a slug with no letters or numbers in both schemas", () => {
    expect(createProjectSchema.safeParse({ ...valid, slug: "!!!" }).success).toBe(false)
    expect(updateProjectSchema.safeParse({ slug: "!!!" }).success).toBe(false)
  })

  it("accepts a normal slug", () => {
    expect(createProjectSchema.safeParse({ ...valid, slug: "My Project" }).success).toBe(true)
    expect(updateProjectSchema.safeParse({ slug: "My Project" }).success).toBe(true)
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
    // UPDATE value order: name, slug, tagline, description, url, image_url, ...
    expect(values[5]).toBeNull()
  })

  it("normalizes empty seo fields to null", async () => {
    sqlMock.mockResolvedValueOnce([row]).mockResolvedValueOnce([row])
    await updateProject("p1", { seo_title: "  ", seo_description: "" })
    // seo_title and seo_description are values[9] and values[10]
    expect(valuesOf(1)[9]).toBeNull()
    expect(valuesOf(1)[10]).toBeNull()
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

describe("createProject slug fallback", () => {
  it("uses 'project' for a non-Latin name", async () => {
    sqlMock.mockResolvedValueOnce([]) // slug exists check
    sqlMock.mockResolvedValueOnce([row])
    await createProject({ ...valid, name: "کشتیار" })
    expect(valuesOf(1)[1]).toBe("project")
  })
})
