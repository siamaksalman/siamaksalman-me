# Minimal OAuth Layer for `/api/mcp` — Design

Date: 2026-10-06
Status: Implemented (amended 2026-10-31: tokens tied to `oauth_connections` rows, see below)

## Goal

Let OAuth-only MCP clients (Grok's custom connector, which asks for Client ID, authorization endpoint, token endpoint, scopes and token auth method) call `/api/mcp` with the same access API keys give today. Single-admin blog, so the layer stays minimal.

## Decisions (agreed)

- **Stateless tokens (approach A):** auth codes, access tokens and refresh tokens are JWTs signed with `JWT_SECRET` via `jose`. No new tables, no migration.
- **Authorize step:** admin login + explicit Approve click. No auto-approve.
- **Client:** one fixed public client, `client_id = blog-mcp`. No dynamic client registration.
- **Redirect URI:** Grok shows no callback URL, so there is no allowlist. Any `https://` redirect URI is accepted, plus `http://localhost` and `http://127.0.0.1` (any port). Optional `OAUTH_REDIRECT_URIS` env var (comma-separated, exact match) locks it down later.
- **PKCE:** `S256` mandatory. Token auth method `none`.
- **Existing auth unchanged:** API keys and `BLOG_WRITE_API_KEY` keep working. `/api/mcp` still rejects session cookies.

## Endpoints

| Path | Purpose |
|------|---------|
| `GET /.well-known/oauth-authorization-server` | Authorization server metadata (issuer, endpoints, `S256`, `none`, grant types) |
| `GET /.well-known/oauth-protected-resource` | Resource metadata for `/api/mcp`, points at the authorization server |
| `GET /oauth/authorize` | Validate request, admin login if needed, consent page |
| `POST /api/oauth/authorize` | Consent form target: re-validate, check CSRF, issue code or deny |
| `POST /api/oauth/token` | `authorization_code` and `refresh_token` grants |

`/api/mcp` 401 responses gain `WWW-Authenticate: Bearer resource_metadata="<origin>/.well-known/oauth-protected-resource"`.

## Token model

All tokens are JWTs signed HS256 with `JWT_SECRET`, with a `typ`-style claim `use` to prevent cross-use.

| Token | `use` | Lifetime | Claims |
|-------|-------|----------|--------|
| Auth code | `code` | 60 s | `client_id`, `redirect_uri`, `code_challenge`, `scope` |
| Access token | `access` | 1 h | `aud=<origin>/api/mcp`, `scope=mcp`, `jti` |
| Refresh token | `refresh` | 30 d | `client_id`, `scope`, `jti` |

- Verification checks signature, expiry, `use`, and (for access) `aud`.
- Individual tokens cannot be revoked. Kill switch: rotate `JWT_SECRET` (also invalidates admin sessions).
- Auth codes are single-use: the code's `jti` is stored as `oauth_connections.code_jti` (unique) at exchange, so a replay is rejected with `invalid_grant`.
- Refresh tokens are not rotated (stateless).
- Signing and verification throw if `JWT_SECRET` is unset or equals the hardcoded default in `lib/auth.ts`. Production has `JWT_SECRET` set (confirmed via `vercel env ls`).

## Authorize flow

1. Validate query: `response_type=code`, `client_id=blog-mcp`, `redirect_uri` (https/localhost rule or allowlist), `code_challenge` + `code_challenge_method=S256`, optional `state`/`scope`. On invalid `client_id` or `redirect_uri`, render an error page and never redirect. Other errors redirect back with `error=` and `state`.
2. No admin session: show the existing admin login, then return to the same authorize URL.
3. Session present: consent page naming the client and the redirect URI's host, with Approve and Deny. Approve is a POST protected by a CSRF token (signed, bound to the session user and request parameters).
4. Approve: redirect to `redirect_uri?code=<jwt>&state=<state>`. Deny: redirect with `error=access_denied`.

## Token endpoint

- `application/x-www-form-urlencoded` body.
- `authorization_code`: verify code JWT, `client_id`, `redirect_uri` equality, and `base64url(sha256(code_verifier)) == code_challenge`. Returns `{access_token, token_type: "Bearer", expires_in: 3600, refresh_token, scope}`.
- `refresh_token`: verify refresh JWT, return a new access token (and the same refresh token).
- Errors are standard OAuth JSON (`invalid_request`, `invalid_client`, `invalid_grant`, `unsupported_grant_type`) with `Cache-Control: no-store`.

## Integration with existing auth

`requireApiKeyAccess` in `lib/content-auth.ts` is also used by `requireContentAccess` outside `/api/mcp`, so it stays untouched. A new `requireMcpAccess` (in `lib/oauth.ts`) calls `requireApiKeyAccess` first, then falls back to verifying an OAuth access token, returning `{ kind: "api-key", user: { id: "blog-api", username: "blog-api" } }`. Only `app/api/mcp/route.ts` uses it, so OAuth tokens grant MCP access and nothing else. GitNexus impact analysis still runs before editing `app/api/mcp/route.ts`.

## Code layout

- `lib/oauth.ts` — sign/verify code, access and refresh tokens; PKCE check; redirect URI validation; secret guard.
- `app/.well-known/oauth-authorization-server/route.ts`, `app/.well-known/oauth-protected-resource/route.ts`
- `app/oauth/authorize/page.tsx` (+ small client form/action for Approve/Deny)
- `app/api/oauth/token/route.ts`
- `app/api/mcp/route.ts` — use `requireMcpAccess`, add `WWW-Authenticate` on 401.
- `README.md` — Grok setup values (client ID `blog-mcp`, endpoints, scope `mcp`, auth method `none`).

## Testing (Vitest)

- PKCE success; wrong verifier; wrong `redirect_uri`; wrong `client_id`.
- Expired, tampered, wrong-`use` tokens; wrong `aud`.
- Refresh grant; expired refresh.
- Redirect URI rule (https ok, http non-localhost rejected, allowlist when set).
- Secret guard throws on missing/default `JWT_SECRET`.
- Unauthenticated `/oauth/authorize` shows login; CSRF failure rejected.
- `/api/mcp`: valid JWT accepted, forged/expired rejected, API key and legacy key still accepted, session cookie still rejected, 401 carries `WWW-Authenticate`.

## Out of scope

Dynamic client registration, token revocation/introspection endpoints, multiple clients, scopes beyond `mcp`, refresh-token rotation.

## Amendment 2026-10-31: Connected apps

Stateless tokens left the admin with no record of which clients were connected (Grok, pi). Now:

- Table `oauth_connections` (`pnpm migrate:oauth-connections`): `name`, `redirect_host`, `created_at`, `last_used_at`, `revoked_at`.
- Consent page has a "Connection name" field (default: redirect host). The name rides in the auth code; a row is created at code exchange, so abandoned approvals leave no rows.
- Access and refresh tokens carry `cid`. `/api/mcp` and the refresh grant check the row is not revoked and update `last_used_at` (one query). Tokens without `cid` (issued before this change) are rejected, so clients reconnect once.
- Admin → Settings → Connected apps lists rows and revokes them (`GET /api/admin/oauth-connections`, `DELETE /api/admin/oauth-connections/[id]`).
