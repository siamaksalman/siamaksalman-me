import { describe, it, expect, vi, beforeEach } from "vitest"

const sqlMock = vi.fn()
vi.mock("@/lib/db", () => ({ sql: (...args: unknown[]) => sqlMock(...args) }))

import { getLocalizedPostsPage } from "./locale-posts"

describe("getLocalizedPostsPage", () => {
  beforeEach(() => sqlMock.mockReset())

  it("maps translated and untranslated rows", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 2 }]).mockResolvedValueOnce([
      { id: "1", title: "EN one", slug: "one", excerpt: "e1", created_at: "2026-01-02", t_title: "标题", t_excerpt: "摘要" },
      { id: "2", title: "EN two", slug: "two", excerpt: "e2", created_at: "2026-01-01", t_title: null, t_excerpt: null },
    ])
    const res = await getLocalizedPostsPage("zh-CN", { page: 1 })
    expect(res.items).toEqual([
      { id: "1", title: "标题", slug: "one", excerpt: "摘要", created_at: "2026-01-02", translated: true },
      { id: "2", title: "EN two", slug: "two", excerpt: "e2", created_at: "2026-01-01", translated: false },
    ])
    expect(res).toMatchObject({ total: 2, page: 1, totalPages: 1 })
    // locale is passed as a bound parameter to the rows query
    expect(sqlMock.mock.calls[1].slice(1)).toContain("zh-CN")
  })

  it("falls back to English excerpt when translation has no excerpt", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 1 }]).mockResolvedValueOnce([
      { id: "1", title: "EN", slug: "a", excerpt: "en ex", created_at: "d", t_title: "T", t_excerpt: null },
    ])
    const res = await getLocalizedPostsPage("fr-FR", { page: 1 })
    expect(res.items[0]).toMatchObject({ title: "T", excerpt: "en ex", translated: true })
  })

  it("clamps an out-of-range page", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }]).mockResolvedValueOnce([])
    const res = await getLocalizedPostsPage("de-DE", { page: 99, pageSize: 10 })
    expect(res.page).toBe(3)
    expect(res.totalPages).toBe(3)
    // offset parameter is (3-1)*10
    expect(sqlMock.mock.calls[1].slice(1)).toContain(20)
  })

  it("handles zero posts", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 0 }]).mockResolvedValueOnce([])
    const res = await getLocalizedPostsPage("ja-JP", { page: 5 })
    expect(res).toEqual({ items: [], total: 0, page: 1, totalPages: 1 })
  })
})
