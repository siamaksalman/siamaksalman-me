import { createHash } from "node:crypto"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/oauth-connections", () => ({
  MAX_CONNECTION_NAME_LENGTH: 80,
  createConnection: vi.fn().mockResolvedValue("11111111-2222-3333-4444-555555555555"),
  touchConnection: vi.fn().mockResolvedValue(true),
}))

import { OAUTH_CLIENT_ID, signCode } from "@/lib/oauth"
import { POST } from "@/app/api/oauth/token/route"

const VERIFIER = "v".repeat(64)
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url")
const REDIRECT = "https://grok.example/callback"

const post = (fields: Record<string, string>) =>
  POST(
    new Request("https://blog.example.com/api/oauth/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields),
    }),
  )

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", "test-secret-with-enough-entropy-1234567890")
})

describe("POST /api/oauth/token", () => {
  it("exchanges a code for tokens with no-store caching", async () => {
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
    const res = await post({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT,
      client_id: OAUTH_CLIENT_ID,
      code_verifier: VERIFIER,
    })
    expect(res.status).toBe(200)
    expect(res.headers.get("cache-control")).toBe("no-store")
    expect(await res.json()).toMatchObject({ token_type: "Bearer", scope: "mcp" })
  })

  it("returns an OAuth error for a bad verifier", async () => {
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
    const res = await post({
      grant_type: "authorization_code",
      code,
      redirect_uri: REDIRECT,
      client_id: OAUTH_CLIENT_ID,
      code_verifier: "w".repeat(64),
    })
    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({ error: "invalid_grant" })
  })

  it("returns server_error (not a stack trace) when the secret is unusable", async () => {
    vi.stubEnv("JWT_SECRET", "")
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await post({ grant_type: "refresh_token", refresh_token: "x" })
    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: "server_error" })
  })
})
