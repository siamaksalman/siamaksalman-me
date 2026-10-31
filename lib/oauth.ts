import { createHash, randomUUID, timingSafeEqual } from "node:crypto"

import { type JWTPayload, SignJWT, jwtVerify } from "jose"

import { type ContentAccess, requireApiKeyAccess } from "@/lib/content-auth"
import { MAX_CONNECTION_NAME_LENGTH, createConnection, touchConnection } from "@/lib/oauth-connections"

export const OAUTH_CLIENT_ID = "blog-mcp"
export const OAUTH_SCOPE = "mcp"
export const ACCESS_TOKEN_TTL_SECONDS = 3600

const DEFAULT_SECRET = "your-secret-key-change-in-production"
const PKCE_VERIFIER = /^[A-Za-z0-9\-._~]{43,128}$/
const PKCE_CHALLENGE = /^[A-Za-z0-9\-_]{43}$/
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

type TokenUse = "code" | "access" | "refresh" | "csrf"

// Read per call (not at import) so a missing secret fails closed at use time.
function secretKey() {
  const secret = process.env.JWT_SECRET?.trim()
  if (!secret || secret === DEFAULT_SECRET) {
    throw new Error("JWT_SECRET must be set to a non-default value to use OAuth")
  }
  return new TextEncoder().encode(secret)
}

async function sign(use: TokenUse, ttl: string, claims: JWTPayload = {}, audience?: string) {
  const jwt = new SignJWT({ ...claims, use })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setJti(randomUUID())
    .setExpirationTime(ttl)
  if (audience) jwt.setAudience(audience)
  return jwt.sign(secretKey())
}

// `use` keeps token types apart; admin session JWTs have no `use` and never verify here.
async function verify(token: string, use: TokenUse, audience?: string) {
  const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"], audience })
  if (payload.use !== use) throw new Error("Wrong token type")
  return payload
}

export function getOrigin(headers: Headers, url: string) {
  const host = headers.get("x-forwarded-host")
  if (!host) return new URL(url).origin
  return `${headers.get("x-forwarded-proto") ?? "https"}://${host}`
}

// Admin-chosen label from the consent page; falls back to the redirect host.
export function connectionName(input: string | undefined, redirectUri: string) {
  const trimmed = input?.trim().slice(0, MAX_CONNECTION_NAME_LENGTH)
  return trimmed || new URL(redirectUri).host
}

export function signCode(input: { redirectUri: string; codeChallenge: string; name?: string }) {
  return sign("code", "60s", {
    redirect_uri: input.redirectUri,
    code_challenge: input.codeChallenge,
    client_id: OAUTH_CLIENT_ID,
    name: connectionName(input.name, input.redirectUri),
  })
}

export async function verifyCode(token: string) {
  const payload = await verify(token, "code")
  return {
    clientId: payload.client_id as string,
    redirectUri: payload.redirect_uri as string,
    codeChallenge: payload.code_challenge as string,
    name: payload.name as string,
    jti: payload.jti as string,
  }
}

// `cid` ties every access/refresh token to an oauth_connections row, so it can be listed and revoked.
function connectionId(payload: JWTPayload) {
  if (typeof payload.cid !== "string" || !payload.cid) throw new Error("Token has no connection")
  return payload.cid
}

export function signAccessToken(origin: string, cid: string) {
  return sign("access", `${ACCESS_TOKEN_TTL_SECONDS}s`, { scope: OAUTH_SCOPE, cid }, `${origin}/api/mcp`)
}

export async function verifyAccessToken(token: string, origin: string) {
  const payload = await verify(token, "access", `${origin}/api/mcp`)
  return { ...payload, cid: connectionId(payload) }
}

export function signRefreshToken(cid: string) {
  return sign("refresh", "30d", { client_id: OAUTH_CLIENT_ID, scope: OAUTH_SCOPE, cid })
}

export function signCsrf(username: string, paramsHash: string) {
  return sign("csrf", "10m", { sub: username, ph: paramsHash })
}

export async function verifyCsrf(token: string, username: string, paramsHash: string) {
  try {
    const payload = await verify(token, "csrf")
    return payload.sub === username && payload.ph === paramsHash
  } catch {
    return false
  }
}

export function verifyPkce(verifier: string, challenge: string) {
  if (!PKCE_VERIFIER.test(verifier)) return false
  const expected = Buffer.from(createHash("sha256").update(verifier).digest("base64url"))
  const actual = Buffer.from(challenge)
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

export function isAllowedRedirectUri(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.hash || url.username || url.password) return false

  const allowlist = process.env.OAUTH_REDIRECT_URIS?.split(",").map((entry) => entry.trim()).filter(Boolean)
  if (allowlist?.length) return allowlist.includes(value)

  if (url.protocol === "https:") return true
  return url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname)
}

export interface AuthorizeRequest {
  clientId: string
  redirectUri: string
  codeChallenge: string
  state: string | null
}

export type AuthorizeValidation =
  | { ok: true; request: AuthorizeRequest }
  | { ok: false; kind: "fatal"; message: string }
  | { ok: false; kind: "redirect"; redirectUri: string; error: string; description: string; state: string | null }

export function validateAuthorizeParams(params: Record<string, string | undefined>): AuthorizeValidation {
  if (params.client_id !== OAUTH_CLIENT_ID) {
    return { ok: false, kind: "fatal", message: "Unknown client_id." }
  }
  const redirectUri = params.redirect_uri
  if (!redirectUri || !isAllowedRedirectUri(redirectUri)) {
    return { ok: false, kind: "fatal", message: "Invalid or disallowed redirect_uri." }
  }

  const state = params.state ?? null
  const fail = (error: string, description: string): AuthorizeValidation => ({
    ok: false,
    kind: "redirect",
    redirectUri,
    error,
    description,
    state,
  })

  if (params.response_type !== "code") return fail("unsupported_response_type", "Only response_type=code is supported.")
  if (params.code_challenge_method !== "S256") return fail("invalid_request", "code_challenge_method must be S256.")
  if (!params.code_challenge || !PKCE_CHALLENGE.test(params.code_challenge)) {
    return fail("invalid_request", "A valid S256 code_challenge is required.")
  }

  return { ok: true, request: { clientId: OAUTH_CLIENT_ID, redirectUri, codeChallenge: params.code_challenge, state } }
}

export function hashAuthorizeRequest(request: AuthorizeRequest) {
  return createHash("sha256")
    .update(JSON.stringify([request.clientId, request.redirectUri, request.codeChallenge, request.state]))
    .digest("hex")
}

export function buildRedirect(redirectUri: string, params: Record<string, string | null>) {
  const url = new URL(redirectUri)
  for (const [key, value] of Object.entries(params)) {
    if (value !== null) url.searchParams.set(key, value)
  }
  return url.toString()
}

export function toParamRecord(entries: Iterable<[string, unknown]>) {
  const record: Record<string, string | undefined> = {}
  for (const [key, value] of entries) {
    const first = Array.isArray(value) ? value[0] : value
    if (typeof first === "string" && !(key in record)) record[key] = first
  }
  return record
}

function oauthError(status: number, error: string, description: string) {
  return { status, body: { error, error_description: description } }
}

async function issueTokens(origin: string, cid: string, refreshToken?: string) {
  return {
    status: 200,
    body: {
      access_token: await signAccessToken(origin, cid),
      token_type: "Bearer",
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: refreshToken ?? (await signRefreshToken(cid)),
      scope: OAUTH_SCOPE,
    },
  }
}

export async function exchangeToken(
  form: Record<string, string | undefined>,
  origin: string,
): Promise<{ status: number; body: object }> {
  secretKey() // misconfiguration must surface as a server error, not as invalid_grant

  if (form.grant_type === "authorization_code") {
    const { code, redirect_uri: redirectUri, code_verifier: verifier, client_id: clientId } = form
    if (!code || !redirectUri || !verifier) {
      return oauthError(400, "invalid_request", "code, redirect_uri and code_verifier are required.")
    }
    if (clientId !== OAUTH_CLIENT_ID) return oauthError(401, "invalid_client", "Unknown client_id.")

    let grant: Awaited<ReturnType<typeof verifyCode>>
    try {
      grant = await verifyCode(code)
    } catch {
      return oauthError(400, "invalid_grant", "Authorization code is invalid or expired.")
    }
    if (grant.redirectUri !== redirectUri || !verifyPkce(verifier, grant.codeChallenge)) {
      return oauthError(400, "invalid_grant", "redirect_uri or code_verifier does not match the authorization request.")
    }
    const cid = await createConnection(
      connectionName(grant.name, grant.redirectUri),
      new URL(grant.redirectUri).host,
      grant.jti,
    )
    if (!cid) return oauthError(400, "invalid_grant", "Authorization code was already used.")
    return issueTokens(origin, cid)
  }

  if (form.grant_type === "refresh_token") {
    if (!form.refresh_token) return oauthError(400, "invalid_request", "refresh_token is required.")
    if (form.client_id && form.client_id !== OAUTH_CLIENT_ID) return oauthError(401, "invalid_client", "Unknown client_id.")
    let cid: string
    try {
      cid = connectionId(await verify(form.refresh_token, "refresh"))
    } catch {
      return oauthError(400, "invalid_grant", "Refresh token is invalid or expired.")
    }
    if (!(await touchConnection(cid))) {
      return oauthError(400, "invalid_grant", "This connection was revoked.")
    }
    return issueTokens(origin, cid, form.refresh_token)
  }

  return oauthError(400, "unsupported_grant_type", "Supported grants: authorization_code, refresh_token.")
}

function bearerToken(request: Request) {
  return request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || null
}

// API keys (existing check) or an OAuth access token. Only /api/mcp uses this.
export async function requireMcpAccess(request: Request): Promise<ContentAccess | null> {
  const apiKeyAccess = await requireApiKeyAccess(request)
  if (apiKeyAccess) return apiKeyAccess

  const token = bearerToken(request)
  if (!token) return null

  try {
    const { cid } = await verifyAccessToken(token, getOrigin(request.headers, request.url))
    if (!(await touchConnection(cid))) return null
    return { kind: "api-key", user: { id: "blog-api", username: "blog-api" } }
  } catch {
    // Bad token, revoked connection or DB down: fail closed.
    return null
  }
}
