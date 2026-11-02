import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { escapeLike, getPublishedPostsPage, parseListParams, POSTS_PAGE_SIZE } from "@/lib/post-search"

const sqlMock = vi.mocked(sql)
const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)
const textOf = (call: number) => (sqlMock.mock.calls[call][0] as unknown as string[]).join("?")
const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }))

beforeEach(() => {
  sqlMock.mockReset()
})

describe("parseListParams", () => {
  it("defaults", () => {
    expect(parseListParams({})).toEqual({ page: 1, q: "" })
  })
  it("parses page", () => {
    expect(parseListParams({ page: "3" }).page).toBe(3)
    expect(parseListParams({ page: ["2", "5"] }).page).toBe(2)
  })
  it("falls back to 1 on bad pages", () => {
    for (const p of ["0", "-2", "abc", "2.5"]) expect(parseListParams({ page: p }).page).toBe(1)
  })
  it("trims and caps q", () => {
    expect(parseListParams({ q: "  hi  " }).q).toBe("hi")
    expect(parseListParams({ q: "x".repeat(300) }).q).toHaveLength(200)
    expect(parseListParams({ q: ["a", "b"] }).q).toBe("a")
  })
})

describe("escapeLike", () => {
  it("escapes backslash, percent, underscore", () => {
    expect(escapeLike("50%_off\\")).toBe("50\\%\\_off\\\\")
  })
})

describe("getPublishedPostsPage", () => {
  it("pages without q", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }] as never).mockResolvedValueOnce(rows(10) as never)
    const r = await getPublishedPostsPage({ page: 3, q: "" })
    expect(POSTS_PAGE_SIZE).toBe(10)
    expect(r).toMatchObject({ page: 3, totalPages: 3, total: 25 })
    expect(r.posts).toHaveLength(10)
    expect(valuesOf(1)).toEqual(expect.arrayContaining([10, 20]))
  })
  it("clamps page above range", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 25 }] as never).mockResolvedValueOnce(rows(5) as never)
    const r = await getPublishedPostsPage({ page: 99, q: "" })
    expect(r.page).toBe(3)
    expect(valuesOf(1)).toEqual(expect.arrayContaining([10, 20]))
  })
  it("handles empty result", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 0 }] as never).mockResolvedValueOnce([] as never)
    const r = await getPublishedPostsPage({ page: 5, q: "" })
    expect(r).toEqual({ posts: [], total: 0, page: 1, totalPages: 1 })
    expect(valuesOf(1)).toEqual(expect.arrayContaining([10, 0]))
  })
  it("runs a search as one query and returns the total with the page", async () => {
    sqlMock.mockResolvedValueOnce([
      { id: "1", total: 12, current_page: 2 },
      { id: "2", total: 12, current_page: 2 },
    ] as never)
    const r = await getPublishedPostsPage({ page: 2, q: "LLM" })
    expect(sqlMock).toHaveBeenCalledTimes(1)
    expect(r).toEqual({ posts: [{ id: "1" }, { id: "2" }], total: 12, page: 2, totalPages: 2 })
  })
  it("returns an empty first page when nothing matches", async () => {
    sqlMock.mockResolvedValueOnce([] as never)
    const r = await getPublishedPostsPage({ page: 4, q: "kubernetes" })
    expect(r).toEqual({ posts: [], total: 0, page: 1, totalPages: 1 })
  })
  it("binds q safely", async () => {
    sqlMock.mockResolvedValueOnce([] as never)
    await getPublishedPostsPage({ page: 1, q: "a & b:*" })
    expect(textOf(0)).toContain("websearch_to_tsquery('english',")
    expect(textOf(0)).not.toContain("a & b:*")
    expect(valuesOf(0)).toContain("a & b:*")
    expect(valuesOf(0)).toContain("%a & b:*%")
  })
  it("never binds the body pattern for queries under 3 characters", async () => {
    sqlMock.mockResolvedValueOnce([] as never)
    await getPublishedPostsPage({ page: 1, q: "a" })
    expect(valuesOf(0)).toContain("%a%")
    expect(valuesOf(0)).toContain(null)
  })
})
