import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { listPostsPage, listProjectsPage } from "@/lib/admin-lists"

const sqlMock = vi.mocked(sql)
const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)
const textOf = (call: number) => (sqlMock.mock.calls[call][0] as unknown as string[]).join("?")

const postRow = {
  id: "p1",
  title: "T",
  slug: "t",
  excerpt: "e",
  published: true,
  created_at: "2025-01-01",
  updated_at: "2025-01-02",
  seo_title: null,
  seo_description: null,
  word_count: 450,
  translation_locales: ["zh-CN"],
}

beforeEach(() => {
  sqlMock.mockReset()
})

describe("listPostsPage", () => {
  it("maps rows, never selects content, and returns paging info", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }]).mockResolvedValueOnce([postRow])
    const res = await listPostsPage({ page: 2, q: "", status: "all" })
    expect(res).toEqual({ items: [postRow], total: 25, page: 2, totalPages: 3 })
    const rowsSql = textOf(1)
    expect(rowsSql).toContain("word_count")
    expect(rowsSql).toContain("translation_locales")
    expect(rowsSql).toContain("post_translations")
    expect(rowsSql).not.toMatch(/p\.content\s+AS|p\.content\s*,\s*p\.|SELECT p\.content/)
    expect(rowsSql).toContain("regexp_split_to_table(p.content")
    expect(rowsSql).toContain("ORDER BY p.created_at DESC")
  })

  it("passes limit 10 and offset for the page", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }]).mockResolvedValueOnce([])
    await listPostsPage({ page: 3, q: "", status: "all" })
    const v = valuesOf(1)
    expect(v).toContain(10)
    expect(v).toContain(20)
  })

  it("clamps a page beyond the end to the last page", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }]).mockResolvedValueOnce([])
    const res = await listPostsPage({ page: 99, q: "", status: "all" })
    expect(res.page).toBe(3)
    expect(valuesOf(1)).toContain(20)
  })

  it("returns an empty first page without a row query when nothing matches", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 0 }])
    const res = await listPostsPage({ page: 4, q: "zzz", status: "all" })
    expect(res).toEqual({ items: [], total: 0, page: 1, totalPages: 1 })
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })

  it("escapes LIKE wildcards in q for both queries", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([postRow])
    await listPostsPage({ page: 1, q: "50%_off", status: "all" })
    for (const call of [0, 1]) {
      expect(valuesOf(call)).toContain("%50\\%\\_off%")
      expect(textOf(call)).toContain("ILIKE")
    }
  })

  it("applies the status filter as a published boolean", async () => {
    for (const [status, expected] of [["published", true], ["draft", false], ["all", null]] as const) {
      sqlMock.mockReset().mockResolvedValueOnce([{ total: 0 }])
      await listPostsPage({ page: 1, q: "", status })
      expect(valuesOf(0)).toContain(expected)
    }
  })
})

describe("listProjectsPage", () => {
  const projectRow = { id: "x", name: "N", slug: "n", tagline: "t", published: false, sort_order: 1 }

  it("returns items and paging, ordered like listProjects", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 11 }]).mockResolvedValueOnce([projectRow])
    const res = await listProjectsPage({ page: 2, q: "", status: "draft" })
    expect(res).toEqual({ items: [projectRow], total: 11, page: 2, totalPages: 2 })
    expect(textOf(1)).toContain("ORDER BY sort_order ASC, created_at DESC")
    expect(valuesOf(1)).toContain(10)
    expect(valuesOf(0)).toContain(false)
  })

  it("escapes q and matches name, slug, tagline", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([projectRow])
    await listProjectsPage({ page: 1, q: "a_b", status: "all" })
    expect(valuesOf(1)).toContain("%a\\_b%")
    const t = textOf(1)
    for (const col of ["name", "slug", "tagline"]) expect(t).toContain(`${col} ILIKE`)
  })

  it("clamps the page", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 3 }]).mockResolvedValueOnce([projectRow])
    expect((await listProjectsPage({ page: 7, q: "", status: "all" })).page).toBe(1)
  })
})
