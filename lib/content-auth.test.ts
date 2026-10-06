import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/auth", () => ({ getSession: vi.fn() }))
vi.mock("@/lib/api-keys", () => ({ verifyApiKey: vi.fn() }))

import { verifyApiKey } from "@/lib/api-keys"
import { getSession } from "@/lib/auth"
import { requireApiKeyAccess, requireContentAccess } from "@/lib/content-auth"

const getSessionMock = vi.mocked(getSession)
const verifyMock = vi.mocked(verifyApiKey)

const bearer = (key: string) => new Request("http://x/api", { headers: { authorization: `Bearer ${key}` } })
const headerKey = (key: string) => new Request("http://x/api", { headers: { "x-blog-api-key": key } })
const anonymous = () => new Request("http://x/api")

beforeEach(() => {
  getSessionMock.mockReset().mockResolvedValue(null)
  verifyMock.mockReset().mockResolvedValue(false)
  vi.stubEnv("BLOG_WRITE_API_KEY", "")
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("requireApiKeyAccess", () => {
  it("accepts a valid panel key via Bearer and via x-blog-api-key", async () => {
    verifyMock.mockResolvedValue(true)
    expect((await requireApiKeyAccess(bearer("blog_a")))?.kind).toBe("api-key")
    expect((await requireApiKeyAccess(headerKey("blog_a")))?.kind).toBe("api-key")
  })

  it("rejects unknown/revoked panel keys and anonymous requests", async () => {
    expect(await requireApiKeyAccess(bearer("blog_revoked"))).toBeNull()
    expect(await requireApiKeyAccess(anonymous())).toBeNull()
    expect(await requireApiKeyAccess(bearer("   "))).toBeNull()
  })

  it("accepts the legacy BLOG_WRITE_API_KEY and rejects near-misses", async () => {
    vi.stubEnv("BLOG_WRITE_API_KEY", "legacy-secret")
    expect((await requireApiKeyAccess(bearer("legacy-secret")))?.kind).toBe("api-key")
    expect(await requireApiKeyAccess(bearer("legacy-secreT"))).toBeNull()
    expect(await requireApiKeyAccess(bearer("legacy"))).toBeNull()
  })

  it("never authenticates with an empty legacy key configured", async () => {
    expect(await requireApiKeyAccess(headerKey(""))).toBeNull()
  })

  it("fails closed for panel keys but keeps legacy working when verifyApiKey throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    verifyMock.mockRejectedValue(new Error("relation api_keys does not exist"))

    expect(await requireApiKeyAccess(bearer("blog_a"))).toBeNull()

    vi.stubEnv("BLOG_WRITE_API_KEY", "legacy-secret")
    expect((await requireApiKeyAccess(bearer("legacy-secret")))?.kind).toBe("api-key")
  })
})

describe("requireContentAccess", () => {
  it("prefers the admin session and skips key lookup", async () => {
    getSessionMock.mockResolvedValue({ id: "1", username: "admin" })
    const access = await requireContentAccess(anonymous())
    expect(access?.kind).toBe("session")
    expect(verifyMock).not.toHaveBeenCalled()
  })

  it("falls back to API keys when there is no session", async () => {
    verifyMock.mockResolvedValue(true)
    expect((await requireContentAccess(bearer("blog_a")))?.kind).toBe("api-key")
    expect(await requireContentAccess(anonymous())).toBeNull()
  })
})
