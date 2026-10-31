import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/oauth-connections", () => ({
  MAX_CONNECTION_NAME_LENGTH: 80,
  createConnection: vi.fn().mockResolvedValue("11111111-2222-3333-4444-555555555555"),
  touchConnection: vi.fn().mockResolvedValue(true),
}))

vi.mock("@/lib/auth", () => ({ getSession: vi.fn() }))

import { getSession } from "@/lib/auth"
import { OAUTH_CLIENT_ID, hashAuthorizeRequest, signCsrf, verifyCode } from "@/lib/oauth"
import { POST } from "@/app/api/oauth/authorize/route"

const sessionMock = vi.mocked(getSession)
const REDIRECT = "https://grok.example/callback"
const CHALLENGE = createHash("sha256").update("v".repeat(64)).digest("base64url")
const authRequest = { clientId: OAUTH_CLIENT_ID, redirectUri: REDIRECT, codeChallenge: CHALLENGE, state: "xyz" }

async function submit(overrides: Record<string, string> = {}, decision = "approve") {
  const form = new FormData()
  const fields = {
    response_type: "code",
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: REDIRECT,
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "xyz",
    csrf: await signCsrf("admin", hashAuthorizeRequest(authRequest)),
    decision,
    ...overrides,
  }
  for (const [key, value] of Object.entries(fields)) form.set(key, value)
  return POST(new Request("https://blog.example.com/api/oauth/authorize", { method: "POST", body: form }))
}

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test-secret-with-enough-entropy-1234567890")
  vi.stubEnv("OAUTH_REDIRECT_URIS", "")
  sessionMock.mockReset().mockResolvedValue({ id: "1", username: "admin" })
})

describe("POST /api/oauth/authorize", () => {
  it("rejects requests without an admin session", async () => {
    sessionMock.mockResolvedValue(null)
    expect((await submit()).status).toBe(401)
  })

  it("approves: redirects with a verifiable code and state", async () => {
    const res = await submit()
    expect(res.status).toBe(303)
    const location = new URL(res.headers.get("location")!)
    expect(location.origin + location.pathname).toBe(REDIRECT)
    expect(location.searchParams.get("state")).toBe("xyz")
    await expect(verifyCode(location.searchParams.get("code")!)).resolves.toMatchObject({
      redirectUri: REDIRECT,
      codeChallenge: CHALLENGE,
    })
  })

  it("carries the connection name into the code, defaulting to the redirect host", async () => {
    const named = new URL((await submit({ name: "Grok" })).headers.get("location")!)
    await expect(verifyCode(named.searchParams.get("code")!)).resolves.toMatchObject({ name: "Grok" })
    const unnamed = new URL((await submit({ name: "   " })).headers.get("location")!)
    await expect(verifyCode(unnamed.searchParams.get("code")!)).resolves.toMatchObject({ name: "grok.example" })
  })

  it("denies: redirects with access_denied and no code", async () => {
    const location = new URL((await submit({}, "deny")).headers.get("location")!)
    expect(location.searchParams.get("error")).toBe("access_denied")
    expect(location.searchParams.get("code")).toBeNull()
  })

  it("rejects a missing, forged or parameter-mismatched CSRF token", async () => {
    expect((await submit({ csrf: "" })).status).toBe(403)
    expect((await submit({ csrf: "garbage" })).status).toBe(403)
    expect((await submit({ redirect_uri: "https://attacker.example/cb" })).status).toBe(403)
  })

  it("never redirects to a disallowed redirect_uri", async () => {
    const res = await submit({ redirect_uri: "http://evil.example/cb" })
    expect(res.status).toBe(400)
    expect(res.headers.get("location")).toBeNull()
  })
})
