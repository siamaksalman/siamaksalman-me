import { createHash } from "node:crypto"
import { SignJWT } from "jose"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/content-auth", () => ({ requireApiKeyAccess: vi.fn() }))
vi.mock("@/lib/oauth-connections", () => ({
  MAX_CONNECTION_NAME_LENGTH: 80,
  createConnection: vi.fn(),
  touchConnection: vi.fn(),
}))

import { requireApiKeyAccess } from "@/lib/content-auth"
import { createConnection, touchConnection } from "@/lib/oauth-connections"
import {
  OAUTH_CLIENT_ID,
  exchangeToken,
  getOrigin,
  isAllowedRedirectUri,
  requireMcpAccess,
  signAccessToken,
  signCode,
  signCsrf,
  signRefreshToken,
  validateAuthorizeParams,
  verifyAccessToken,
  verifyCode,
  verifyCsrf,
  verifyPkce,
} from "@/lib/oauth"

const ORIGIN = "https://blog.example.com"
const SECRET = "test-secret-with-enough-entropy-1234567890"
const REDIRECT = "https://grok.example/callback"
const VERIFIER = "v".repeat(64)
const CHALLENGE = createHash("sha256").update(VERIFIER).digest("base64url")

const CID = "11111111-2222-3333-4444-555555555555"

const apiKeyMock = vi.mocked(requireApiKeyAccess)
const createMock = vi.mocked(createConnection)
const touchMock = vi.mocked(touchConnection)

beforeEach(() => {
  vi.stubEnv("JWT_SECRET", SECRET)
  vi.stubEnv("OAUTH_REDIRECT_URIS", "")
  apiKeyMock.mockReset().mockResolvedValue(null)
  createMock.mockReset().mockResolvedValue(CID)
  touchMock.mockReset().mockResolvedValue(true)
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe("secret guard", () => {
  it.each([[""], ["your-secret-key-change-in-production"]])("refuses to sign with JWT_SECRET=%j", async (value) => {
    vi.stubEnv("JWT_SECRET", value)
    await expect(signAccessToken(ORIGIN, CID)).rejects.toThrow(/JWT_SECRET/)
  })
})

describe("verifyPkce", () => {
  it("accepts the matching verifier", () => {
    expect(verifyPkce(VERIFIER, CHALLENGE)).toBe(true)
  })

  it("rejects a wrong verifier", () => {
    expect(verifyPkce("w".repeat(64), CHALLENGE)).toBe(false)
  })

  it("rejects verifiers that are too short or use illegal characters", () => {
    expect(verifyPkce("short", CHALLENGE)).toBe(false)
    expect(verifyPkce(`${"v".repeat(63)}!`, CHALLENGE)).toBe(false)
  })
})

describe("isAllowedRedirectUri", () => {
  it.each([
    ["https://grok.example/callback", true],
    ["http://localhost:8080/cb", true],
    ["http://127.0.0.1:3000/cb", true],
    ["http://evil.example/cb", false],
    ["https://user:pw@grok.example/cb", false],
    ["https://grok.example/cb#frag", false],
    ["javascript:alert(1)", false],
    ["not a url", false],
  ])("%s -> %s", (uri, expected) => {
    expect(isAllowedRedirectUri(uri)).toBe(expected)
  })

  it("uses an exact-match allowlist when OAUTH_REDIRECT_URIS is set", () => {
    vi.stubEnv("OAUTH_REDIRECT_URIS", "https://a.example/cb, https://b.example/cb")
    expect(isAllowedRedirectUri("https://b.example/cb")).toBe(true)
    expect(isAllowedRedirectUri(REDIRECT)).toBe(false)
  })
})

describe("validateAuthorizeParams", () => {
  const good = {
    response_type: "code",
    client_id: OAUTH_CLIENT_ID,
    redirect_uri: REDIRECT,
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "xyz",
  }

  it("accepts a valid request", () => {
    expect(validateAuthorizeParams(good)).toEqual({
      ok: true,
      request: { clientId: OAUTH_CLIENT_ID, redirectUri: REDIRECT, codeChallenge: CHALLENGE, state: "xyz" },
    })
  })

  it("is fatal (no redirect) for a bad client_id or redirect_uri", () => {
    expect(validateAuthorizeParams({ ...good, client_id: "other" })).toMatchObject({ ok: false, kind: "fatal" })
    expect(validateAuthorizeParams({ ...good, redirect_uri: "http://evil.example/cb" })).toMatchObject({
      ok: false,
      kind: "fatal",
    })
  })

  it("redirects with an error for a bad response_type or missing/plain PKCE", () => {
    expect(validateAuthorizeParams({ ...good, response_type: "token" })).toMatchObject({
      ok: false,
      kind: "redirect",
      error: "unsupported_response_type",
      state: "xyz",
    })
    expect(validateAuthorizeParams({ ...good, code_challenge: undefined })).toMatchObject({
      ok: false,
      kind: "redirect",
      error: "invalid_request",
    })
    expect(validateAuthorizeParams({ ...good, code_challenge_method: "plain" })).toMatchObject({
      ok: false,
      kind: "redirect",
      error: "invalid_request",
    })
  })
})

describe("tokens", () => {
  it("round-trips an auth code", async () => {
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
    await expect(verifyCode(code)).resolves.toMatchObject({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
  })

  it("rejects an expired auth code", async () => {
    vi.useFakeTimers()
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
    vi.advanceTimersByTime(61_000)
    await expect(verifyCode(code)).rejects.toThrow()
  })

  it("rejects a tampered token", async () => {
    const token = await signAccessToken(ORIGIN, CID)
    await expect(verifyAccessToken(`${token.slice(0, -2)}xx`, ORIGIN)).rejects.toThrow()
  })

  it("rejects an access token for a different audience", async () => {
    const token = await signAccessToken("https://other.example", CID)
    await expect(verifyAccessToken(token, ORIGIN)).rejects.toThrow()
  })

  it("does not accept a refresh token or a code as an access token", async () => {
    await expect(verifyAccessToken(await signRefreshToken(CID), ORIGIN)).rejects.toThrow()
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE })
    await expect(verifyAccessToken(code, ORIGIN)).rejects.toThrow()
  })

  it("does not accept an admin session JWT as an access token", async () => {
    const session = await new SignJWT({ userId: "1", username: "admin" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("7d")
      .sign(new TextEncoder().encode(SECRET))
    await expect(verifyAccessToken(session, ORIGIN)).rejects.toThrow()
  })

  it("rejects an expired access token", async () => {
    vi.useFakeTimers()
    const token = await signAccessToken(ORIGIN, CID)
    vi.advanceTimersByTime(3_601_000)
    await expect(verifyAccessToken(token, ORIGIN)).rejects.toThrow()
  })

  it("binds the CSRF token to user and parameters", async () => {
    const token = await signCsrf("admin", "hash-a")
    await expect(verifyCsrf(token, "admin", "hash-a")).resolves.toBe(true)
    await expect(verifyCsrf(token, "admin", "hash-b")).resolves.toBe(false)
    await expect(verifyCsrf(token, "someone", "hash-a")).resolves.toBe(false)
    await expect(verifyCsrf("garbage", "admin", "hash-a")).resolves.toBe(false)
  })
})

describe("exchangeToken", () => {
  const codeGrant = async (overrides: Record<string, string | undefined> = {}) => ({
    grant_type: "authorization_code",
    code: await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE }),
    redirect_uri: REDIRECT,
    client_id: OAUTH_CLIENT_ID,
    code_verifier: VERIFIER,
    ...overrides,
  })

  it("issues access and refresh tokens for a valid code + verifier", async () => {
    const { status, body } = await exchangeToken(await codeGrant(), ORIGIN)
    expect(status).toBe(200)
    expect(body).toMatchObject({ token_type: "Bearer", expires_in: 3600, scope: "mcp" })
    await expect(verifyAccessToken((body as { access_token: string }).access_token, ORIGIN)).resolves.toMatchObject({
      cid: CID,
    })
    expect(createMock).toHaveBeenCalledWith("grok.example", "grok.example", expect.any(String))
  })

  it("rejects a replayed authorization code", async () => {
    const grant = await codeGrant()
    expect((await exchangeToken(grant, ORIGIN)).status).toBe(200)
    createMock.mockResolvedValueOnce(null) // code_jti already recorded
    expect(await exchangeToken(grant, ORIGIN)).toMatchObject({ status: 400, body: { error: "invalid_grant" } })
    const [first, second] = createMock.mock.calls
    expect(second[2]).toBe(first[2])
  })

  it("records each login as its own named connection", async () => {
    const code = await signCode({ redirectUri: REDIRECT, codeChallenge: CHALLENGE, name: "  Grok  " })
    await exchangeToken(await codeGrant({ code }), ORIGIN)
    createMock.mockResolvedValueOnce("other-cid")
    const piCode = await signCode({ redirectUri: "http://localhost:4567/cb", codeChallenge: CHALLENGE, name: "pi" })
    await exchangeToken(await codeGrant({ code: piCode, redirect_uri: "http://localhost:4567/cb" }), ORIGIN)
    expect(createMock.mock.calls).toEqual([
      ["Grok", "grok.example", expect.any(String)],
      ["pi", "localhost:4567", expect.any(String)],
    ])
  })

  it("rejects a wrong verifier, redirect_uri or client_id", async () => {
    expect((await exchangeToken(await codeGrant({ code_verifier: "w".repeat(64) }), ORIGIN)).body).toMatchObject({
      error: "invalid_grant",
    })
    expect((await exchangeToken(await codeGrant({ redirect_uri: "https://x.example/cb" }), ORIGIN)).body).toMatchObject({
      error: "invalid_grant",
    })
    expect(await exchangeToken(await codeGrant({ client_id: "other" }), ORIGIN)).toMatchObject({
      status: 401,
      body: { error: "invalid_client" },
    })
  })

  it("rejects a missing or garbage code", async () => {
    expect((await exchangeToken(await codeGrant({ code: "garbage" }), ORIGIN)).body).toMatchObject({
      error: "invalid_grant",
    })
    expect((await exchangeToken(await codeGrant({ code: undefined }), ORIGIN)).body).toMatchObject({
      error: "invalid_request",
    })
  })

  it("refreshes an access token", async () => {
    const refresh = await signRefreshToken(CID)
    const { status, body } = await exchangeToken({ grant_type: "refresh_token", refresh_token: refresh }, ORIGIN)
    expect(status).toBe(200)
    await expect(verifyAccessToken((body as { access_token: string }).access_token, ORIGIN)).resolves.toBeTruthy()
  })

  it("rejects a refresh token whose connection was revoked", async () => {
    touchMock.mockResolvedValue(false)
    const refresh = await signRefreshToken(CID)
    expect(await exchangeToken({ grant_type: "refresh_token", refresh_token: refresh }, ORIGIN)).toMatchObject({
      status: 400,
      body: { error: "invalid_grant" },
    })
    expect(touchMock).toHaveBeenCalledWith(CID)
  })

  it("rejects a refresh token issued before connections existed (no cid)", async () => {
    const legacy = await new SignJWT({ use: "refresh", client_id: OAUTH_CLIENT_ID, scope: "mcp" })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime("1h")
      .sign(new TextEncoder().encode(SECRET))
    expect((await exchangeToken({ grant_type: "refresh_token", refresh_token: legacy }, ORIGIN)).body).toMatchObject({
      error: "invalid_grant",
    })
  })

  it("rejects an expired refresh token", async () => {
    vi.useFakeTimers()
    const refresh = await signRefreshToken(CID)
    vi.advanceTimersByTime(31 * 24 * 3600 * 1000)
    expect((await exchangeToken({ grant_type: "refresh_token", refresh_token: refresh }, ORIGIN)).body).toMatchObject({
      error: "invalid_grant",
    })
  })

  it("rejects unsupported grant types", async () => {
    expect((await exchangeToken({ grant_type: "password" }, ORIGIN)).body).toMatchObject({
      error: "unsupported_grant_type",
    })
  })
})

describe("getOrigin", () => {
  it("prefers forwarded headers, then the request URL", () => {
    const forwarded = new Headers({ "x-forwarded-host": "blog.example.com", "x-forwarded-proto": "https" })
    expect(getOrigin(forwarded, "http://internal:3000/x")).toBe(ORIGIN)
    expect(getOrigin(new Headers(), "http://localhost:3000/x")).toBe("http://localhost:3000")
  })
})

describe("requireMcpAccess", () => {
  const req = (token?: string) =>
    new Request("https://blog.example.com/api/mcp", {
      method: "POST",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    })

  it("accepts an API key via the existing check", async () => {
    apiKeyMock.mockResolvedValue({ kind: "api-key", user: { id: "blog-api", username: "blog-api" } })
    await expect(requireMcpAccess(req("blog_x"))).resolves.toMatchObject({ kind: "api-key" })
  })

  it("accepts a valid OAuth access token", async () => {
    const token = await signAccessToken(ORIGIN, CID)
    await expect(requireMcpAccess(req(token))).resolves.toMatchObject({ kind: "api-key" })
  })

  it("rejects forged, wrong-audience and missing tokens", async () => {
    await expect(requireMcpAccess(req("not-a-jwt"))).resolves.toBeNull()
    await expect(requireMcpAccess(req(await signAccessToken("https://other.example", CID)))).resolves.toBeNull()
    await expect(requireMcpAccess(req())).resolves.toBeNull()
  })

  it("rejects a token whose connection was revoked, and records use otherwise", async () => {
    const token = await signAccessToken(ORIGIN, CID)
    await expect(requireMcpAccess(req(token))).resolves.not.toBeNull()
    expect(touchMock).toHaveBeenCalledWith(CID)
    touchMock.mockResolvedValue(false)
    await expect(requireMcpAccess(req(token))).resolves.toBeNull()
  })

  it("fails closed when the connection lookup throws", async () => {
    touchMock.mockRejectedValue(new Error("db down"))
    await expect(requireMcpAccess(req(await signAccessToken(ORIGIN, CID)))).resolves.toBeNull()
  })

  it("fails closed when the secret guard throws", async () => {
    const token = await signAccessToken(ORIGIN, CID)
    vi.stubEnv("JWT_SECRET", "")
    await expect(requireMcpAccess(req(token))).resolves.toBeNull()
  })
})
