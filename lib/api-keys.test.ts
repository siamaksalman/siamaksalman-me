import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { sql } from "@/lib/db"
import { createApiKey, generateApiKey, hashApiKey, listApiKeys, revokeApiKey, verifyApiKey } from "@/lib/api-keys"

const sqlMock = vi.mocked(sql)

// sql is a tagged template: calls[n] = [strings, ...values]
const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)

beforeEach(() => {
  sqlMock.mockReset()
})

describe("generateApiKey / hashApiKey", () => {
  it("generates blog_-prefixed, unique, URL-safe keys", () => {
    const a = generateApiKey()
    const b = generateApiKey()
    expect(a).toMatch(/^blog_[A-Za-z0-9_-]{43}$/)
    expect(a).not.toBe(b)
  })

  it("hashes to deterministic 64-char hex", () => {
    expect(hashApiKey("blog_x")).toMatch(/^[0-9a-f]{64}$/)
    expect(hashApiKey("blog_x")).toBe(hashApiKey("blog_x"))
    expect(hashApiKey("blog_x")).not.toBe(hashApiKey("blog_y"))
  })
})

describe("createApiKey", () => {
  it("stores the hash and 8-char prefix, never the raw key", async () => {
    sqlMock.mockResolvedValueOnce([{ id: "1", name: "laptop", key_prefix: "x" }])
    const { key, record } = await createApiKey("laptop")

    const values = valuesOf(0)
    expect(values).toContain(hashApiKey(key))
    expect(values).toContain(key.slice(0, 8))
    expect(values).not.toContain(key)
    expect(record.id).toBe("1")
  })
})

describe("listApiKeys / revokeApiKey", () => {
  it("lists rows", async () => {
    sqlMock.mockResolvedValueOnce([{ id: "1" }])
    expect(await listApiKeys()).toEqual([{ id: "1" }])
  })

  it("revoke returns true when a row was revoked, false otherwise", async () => {
    sqlMock.mockResolvedValueOnce([{ id: "1" }])
    expect(await revokeApiKey("1")).toBe(true)
    sqlMock.mockResolvedValueOnce([])
    expect(await revokeApiKey("1")).toBe(false)
  })
})

describe("verifyApiKey", () => {
  it("rejects keys without the blog_ prefix without touching the DB", async () => {
    expect(await verifyApiKey("legacy-key")).toBe(false)
    expect(await verifyApiKey("")).toBe(false)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("rejects unknown or revoked keys (lookup filters revoked_at IS NULL)", async () => {
    sqlMock.mockResolvedValueOnce([])
    expect(await verifyApiKey("blog_unknown")).toBe(false)
    expect(sqlMock).toHaveBeenCalledTimes(1)
    expect(String(sqlMock.mock.calls[0][0])).toContain("revoked_at IS NULL")
  })

  it("accepts a valid key and stamps last_used_at", async () => {
    sqlMock.mockResolvedValueOnce([{ id: "k1" }]).mockResolvedValueOnce([])
    expect(await verifyApiKey("blog_valid")).toBe(true)
    expect(sqlMock).toHaveBeenCalledTimes(2)
    expect(valuesOf(1)).toEqual(["k1"])
  })

  it("still accepts when the last_used_at update fails", async () => {
    sqlMock.mockResolvedValueOnce([{ id: "k1" }]).mockRejectedValueOnce(new Error("boom"))
    expect(await verifyApiKey("blog_valid")).toBe(true)
  })
})
