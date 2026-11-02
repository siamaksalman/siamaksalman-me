import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { buildPrefixQuery, escapeLike, getPublishedPostsPage, parseListParams, POSTS_PAGE_SIZE } from "@/lib/post-search"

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

describe("buildPrefixQuery", () => {
  it("ANDs lowercased prefix terms", () => {
    expect(buildPrefixQuery("LLM")).toBe("llm:*")
    expect(buildPrefixQuery("Software  Durable")).toBe("software:* & durable:*")
  })
  it("strips tsquery syntax so output is always valid", () => {
    expect(buildPrefixQuery("foo & bar:* | !baz (qux)")).toBe("foo:* & bar:* & baz:* & qux:*")
    expect(buildPrefixQuery("don't")).toBe("don:*")
  })
  it("keeps non-latin letters and digits", () => {
    expect(buildPrefixQuery("café 2026")).toBe("café:* & 2026:*")
  })
  it("drops terms shorter than 3 characters", () => {
    expect(buildPrefixQuery("AI")).toBeNull()
    expect(buildPrefixQuery("a & b:*")).toBeNull()
    expect(buildPrefixQuery("AI agents")).toBe("agents:*")
  })
  it("returns null when websearch operators are used", () => {
    expect(buildPrefixQuery('"definition of done"')).toBeNull()
    expect(buildPrefixQuery("llms or allocator")).toBeNull()
    expect(buildPrefixQuery("factory -harness")).toBeNull()
  })
  it("still allows hyphenated words and words containing 'or'", () => {
    expect(buildPrefixQuery("multi-agent")).toBe("multi:* & agent:*")
    expect(buildPrefixQuery("orchestrator")).toBe("orchestrator:*")
  })
  it("caps the number of terms", () => {
    expect(buildPrefixQuery(Array.from({ length: 20 }, (_, i) => `word${i}`).join(" "))!.split(" & ")).toHaveLength(8)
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
  it("binds q safely", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 1 }] as never).mockResolvedValueOnce(rows(1) as never)
    await getPublishedPostsPage({ page: 1, q: "a & b:*" })
    for (const i of [0, 1]) {
      expect(textOf(i)).toContain("websearch_to_tsquery('english',")
      expect(textOf(i)).not.toContain("a & b:*")
      expect(valuesOf(i)).toContain("a & b:*")
      expect(valuesOf(i)).toContain("%a & b:*%")
      expect(textOf(i)).toContain("to_tsquery('simple',")
    }
  })
  it("binds the prefix query as a parameter", async () => {
    sqlMock.mockResolvedValueOnce([{ total: 1 }] as never).mockResolvedValueOnce(rows(1) as never)
    await getPublishedPostsPage({ page: 1, q: "LLM" })
    for (const i of [0, 1]) {
      expect(textOf(i)).not.toContain("llm:*")
      expect(valuesOf(i)).toContain("llm:*")
    }
  })
})
