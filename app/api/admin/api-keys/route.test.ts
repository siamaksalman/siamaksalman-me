import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/api-keys", () => ({
  createApiKey: vi.fn(),
  listApiKeys: vi.fn(),
  revokeApiKey: vi.fn(),
}))

import { createApiKey, listApiKeys, revokeApiKey } from "@/lib/api-keys"
import { getSession } from "@/lib/auth"
import { DELETE } from "@/app/api/admin/api-keys/[id]/route"
import { GET, POST } from "@/app/api/admin/api-keys/route"

const getSessionMock = vi.mocked(getSession)
const createMock = vi.mocked(createApiKey)
const listMock = vi.mocked(listApiKeys)
const revokeMock = vi.mocked(revokeApiKey)

const UUID = "123e4567-e89b-12d3-a456-426614174000"
const post = (body: unknown) =>
  new Request("http://x/api/admin/api-keys", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer blog_agentkey" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })

beforeEach(() => {
  getSessionMock.mockReset().mockResolvedValue({ id: "1", username: "admin" })
  createMock.mockReset()
  listMock.mockReset()
  revokeMock.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("session-only access", () => {
  it("returns 401 for every method without a session, even with an API key header", async () => {
    getSessionMock.mockResolvedValue(null)
    expect((await GET()).status).toBe(401)
    expect((await POST(post({ name: "x" }))).status).toBe(401)
    expect((await DELETE(new Request("http://x"), ctx(UUID))).status).toBe(401)
    expect(createMock).not.toHaveBeenCalled()
    expect(revokeMock).not.toHaveBeenCalled()
  })
})

describe("GET", () => {
  it("lists keys", async () => {
    listMock.mockResolvedValue([{ id: "1" } as never])
    const res = await GET()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([{ id: "1" }])
  })
})

describe("POST", () => {
  it("creates a key and returns the raw key once with no-store", async () => {
    createMock.mockResolvedValue({ key: "blog_secret", record: { id: "1", name: "laptop" } as never })
    const res = await POST(post({ name: "  laptop  " }))
    expect(res.status).toBe(201)
    expect(res.headers.get("cache-control")).toBe("no-store")
    expect(createMock).toHaveBeenCalledWith("laptop")
    expect((await res.json()).key).toBe("blog_secret")
  })

  it.each([[{}], [{ name: "" }], [{ name: "   " }], [{ name: 5 }], [{ name: "x".repeat(81) }]])(
    "rejects invalid name %j with 400",
    async (body) => {
      expect((await POST(post(body))).status).toBe(400)
      expect(createMock).not.toHaveBeenCalled()
    },
  )

  it("rejects malformed JSON with 400", async () => {
    expect((await POST(post("{not json"))).status).toBe(400)
  })
})

describe("DELETE", () => {
  it("rejects a non-UUID id with 400 before touching the DB", async () => {
    expect((await DELETE(new Request("http://x"), ctx("nope"))).status).toBe(400)
    expect(revokeMock).not.toHaveBeenCalled()
  })

  it("returns 404 when nothing was revoked, 200 when revoked", async () => {
    revokeMock.mockResolvedValueOnce(false)
    expect((await DELETE(new Request("http://x"), ctx(UUID))).status).toBe(404)
    revokeMock.mockResolvedValueOnce(true)
    const res = await DELETE(new Request("http://x"), ctx(UUID))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true })
  })
})
