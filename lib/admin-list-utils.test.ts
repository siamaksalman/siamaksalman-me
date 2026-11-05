import { describe, expect, it } from "vitest"

import { parseAdminListQuery, wasUpdated } from "@/lib/admin-list-utils"

const sp = (s: string) => new URLSearchParams(s)

describe("parseAdminListQuery", () => {
  it("returns null (legacy mode) when none of page, q, status are present", () => {
    expect(parseAdminListQuery(sp(""))).toBeNull()
    expect(parseAdminListQuery(sp("other=1"))).toBeNull()
  })

  it("applies defaults once any param is present", () => {
    expect(parseAdminListQuery(sp("page=1"))).toEqual({ page: 1, q: "", status: "all" })
    expect(parseAdminListQuery(sp("q="))).toEqual({ page: 1, q: "", status: "all" })
  })

  it("parses page, trimmed q and status", () => {
    expect(parseAdminListQuery(sp("page=3&q=%20hi%20&status=draft"))).toEqual({ page: 3, q: "hi", status: "draft" })
    expect(parseAdminListQuery(sp("status=published"))).toMatchObject({ status: "published" })
  })

  it("falls back to page 1 on bad pages", () => {
    for (const p of ["0", "-2", "abc", "2.5", ""]) {
      expect(parseAdminListQuery(sp(`page=${p}`))).toMatchObject({ page: 1 })
    }
  })

  it("caps q length", () => {
    const r = parseAdminListQuery(sp(`q=${"x".repeat(300)}`))
    expect(r && "q" in r && r.q).toHaveLength(200)
  })

  it("returns an error for an invalid status", () => {
    expect(parseAdminListQuery(sp("status=bogus"))).toEqual({ error: "Invalid status" })
  })
})

describe("wasUpdated", () => {
  it("is false within a minute or for invalid dates", () => {
    expect(wasUpdated("2025-01-01T00:00:00Z", "2025-01-01T00:01:00Z")).toBe(false)
    expect(wasUpdated("2025-01-01T00:00:00Z", "nope")).toBe(false)
  })
  it("is true when more than a minute apart", () => {
    expect(wasUpdated("2025-01-01T00:00:00Z", "2025-01-01T00:01:01Z")).toBe(true)
  })
})
