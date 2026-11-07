import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/rate-limit", () => ({ hitRateLimit: vi.fn(), clientKey: () => "client" }))

import { sql } from "@/lib/db"
import { hitRateLimit } from "@/lib/rate-limit"
import { POST } from "@/app/api/newsletter/route"

const sqlMock = vi.mocked(sql)
const limitMock = vi.mocked(hitRateLimit)
const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request("http://x/api/newsletter", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  )

beforeEach(() => {
  sqlMock.mockReset().mockResolvedValue([])
  limitMock.mockReset().mockResolvedValue({ allowed: true, retryAfter: 0 })
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("POST /api/newsletter", () => {
  it("stores a normalized email and returns 200", async () => {
    const res = await post({ email: "  Reader@Example.COM " })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true })
    expect(sqlMock).toHaveBeenCalledTimes(1)
    expect(sqlMock.mock.calls[0].slice(1)).toContain("reader@example.com")
  })

  it("rejects an invalid email with 400 and does not touch the db", async () => {
    for (const email of ["", "nope", "a@b", "a b@c.com", 42, null]) {
      const res = await post({ email })
      expect(res.status).toBe(400)
    }
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("rejects malformed JSON with 400", async () => {
    expect((await post("{not json")).status).toBe(400)
  })

  it("silently accepts honeypot submissions without storing", async () => {
    const res = await post({ email: "bot@example.com", website: "http://spam" })
    expect(res.status).toBe(200)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("returns 500 when the db fails", async () => {
    sqlMock.mockRejectedValue(new Error("boom"))
    expect((await post({ email: "a@example.com" })).status).toBe(500)
  })

  it("returns 429 with Retry-After when rate limited, without touching the subscribers table", async () => {
    limitMock.mockResolvedValue({ allowed: false, retryAfter: 42 })
    const res = await post({ email: "a@example.com" })
    expect(res.status).toBe(429)
    expect(res.headers.get("retry-after")).toBe("42")
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("applies a per-client limit and a global limit", async () => {
    await post({ email: "a@example.com" })
    const keys = limitMock.mock.calls.map((c) => c[0])
    expect(keys).toContain("newsletter:ip:client")
    expect(keys).toContain("newsletter:global")
  })

  it("does not spend the global budget when the client is already blocked", async () => {
    limitMock.mockResolvedValueOnce({ allowed: false, retryAfter: 10 })
    await post({ email: "a@example.com" })
    expect(limitMock.mock.calls.map((c) => c[0])).not.toContain("newsletter:global")
  })

  it("counts invalid submissions against the limit too", async () => {
    await post({ email: "nope" })
    expect(limitMock).toHaveBeenCalled()
  })

  it("responds identically for new and already-subscribed addresses", async () => {
    const first = await post({ email: "a@example.com" })
    const again = await post({ email: "a@example.com" })
    expect(again.status).toBe(first.status)
    expect(await again.json()).toEqual(await first.clone().json())
  })

  it("rejects non-JSON content types with 415", async () => {
    const res = await post({ email: "a@example.com" }, { "content-type": "text/plain" })
    expect(res.status).toBe(415)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("rejects cross-origin requests with 403", async () => {
    const res = await post({ email: "a@example.com" }, { origin: "https://evil.example" })
    expect(res.status).toBe(403)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("accepts same-origin requests", async () => {
    const res = await post({ email: "a@example.com" }, { origin: "http://x" })
    expect(res.status).toBe(200)
  })

  it("rejects oversized bodies with 413", async () => {
    const res = await post({ email: "a@example.com", pad: "x".repeat(5000) })
    expect(res.status).toBe(413)
    expect(sqlMock).not.toHaveBeenCalled()
  })
})
