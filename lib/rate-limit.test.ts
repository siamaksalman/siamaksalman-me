import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { clientKey, hitRateLimit } from "@/lib/rate-limit"

const sqlMock = vi.mocked(sql)
beforeEach(() => sqlMock.mockReset())

describe("hitRateLimit", () => {
  it("allows up to the limit and blocks beyond it", async () => {
    sqlMock.mockResolvedValueOnce([{ count: 5, retry_after: 100 }])
    expect(await hitRateLimit("k", 5, 600)).toEqual({ allowed: true, retryAfter: 0 })
    sqlMock.mockResolvedValueOnce([{ count: 6, retry_after: 100 }])
    expect(await hitRateLimit("k", 5, 600)).toEqual({ allowed: false, retryAfter: 100 })
  })

  it("never reports a retryAfter below 1 when blocked", async () => {
    sqlMock.mockResolvedValueOnce([{ count: 9, retry_after: 0 }])
    expect((await hitRateLimit("k", 5, 600)).retryAfter).toBe(1)
  })
})

describe("clientKey", () => {
  const req = (h: Record<string, string>) => new Request("http://x", { headers: h })

  it("hashes the ip and never exposes it", () => {
    const key = clientKey(req({ "x-real-ip": "203.0.113.9" }))
    expect(key).toMatch(/^[0-9a-f]{64}$/)
    expect(key).not.toContain("203.0.113.9")
  })

  it("prefers x-real-ip, then the first forwarded-for entry", () => {
    expect(clientKey(req({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe(clientKey(req({ "x-real-ip": "1.1.1.1" })))
  })

  it("is stable for unknown clients so they share one bucket", () => {
    expect(clientKey(req({}))).toBe(clientKey(req({})))
  })
})
