import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/projects", () => ({ listProjects: vi.fn(async () => []) }))

import sitemap, { dynamic } from "@/app/sitemap"
import { sql } from "@/lib/db"

const sqlMock = vi.mocked(sql)
const BASE = "https://siamaksalman.me"

beforeEach(() => {
  sqlMock.mockReset()
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", BASE)
  vi.stubEnv("DATABASE_URL", "postgres://test")
})
afterEach(() => vi.unstubAllEnvs())

describe("sitemap", () => {
  it("is rendered per request, so it never serves a cached list of posts", () => {
    // Prerendering or ISR caches the DB queries in Next's data cache and drops new posts.
    expect(dynamic).toBe("force-dynamic")
  })

  it("lists the /posts index", async () => {
    sqlMock.mockResolvedValue([] as never)
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls).toContain(`${BASE}/posts`)
  })

  it("lists every published post returned by the database", async () => {
    sqlMock
      .mockResolvedValueOnce([
        { slug: "older-post", updated_at: "2026-01-06T00:00:00Z", created_at: "2026-01-06T00:00:00Z" },
        { slug: "just-published", updated_at: "2026-11-02T08:52:33Z", created_at: "2026-11-02T08:52:33Z" },
      ] as never)
      .mockResolvedValueOnce([] as never)

    const urls = (await sitemap()).map((e) => e.url)

    expect(urls).toContain(`${BASE}/posts/older-post`)
    expect(urls).toContain(`${BASE}/posts/just-published`)
  })

  it("dates the homepage by the newest post", async () => {
    sqlMock
      .mockResolvedValueOnce([
        { slug: "a", updated_at: "2026-01-06T00:00:00Z", created_at: "2026-01-06T00:00:00Z" },
        { slug: "b", updated_at: "2026-11-02T08:52:33Z", created_at: "2026-11-02T08:52:33Z" },
      ] as never)
      .mockResolvedValueOnce([] as never)

    const home = (await sitemap()).find((e) => e.url === BASE)
    expect(home?.lastModified).toEqual(new Date("2026-11-02T08:52:33Z"))
  })

  it("only queries published posts", async () => {
    sqlMock.mockResolvedValue([] as never)
    await sitemap()
    const firstQuery = (sqlMock.mock.calls[0][0] as unknown as string[]).join("?")
    expect(firstQuery).toMatch(/published\s*=\s*true/)
  })
})
