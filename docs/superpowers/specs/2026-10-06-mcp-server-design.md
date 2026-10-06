# MCP Server for Admin Panel — Design

Date: 2026-10-06
Status: Draft, awaiting review

## Goal

Let agents (Claude Code, Claude.ai connectors, cloud/scheduled agents) publish blog posts, with translations when needed, through MCP tools instead of hand-written REST calls. API keys used by agents are created and revoked in the admin panel.

## Decisions (agreed)

- **Transport:** remote HTTP MCP endpoint at `/api/mcp` inside the Next.js app. No stdio entry point.
- **Translation:** the agent produces translated text; the server only stores it. No Gemini call in the MCP path.
- **Keys:** managed in the admin panel (DB-backed). `BLOG_WRITE_API_KEY` stays as a legacy fallback so existing callers keep working; it can be removed later.
- **Drafts by default:** `create_post` defaults to `published: false`.
- **Scope of v1:** minimal tool set; no delete, no server-side translate.

## Architecture

```
agent ──HTTP + Bearer key──> app/api/mcp/route.ts (mcp-handler, stateless)
                                  │  auth: requireApiKeyAccess (lib/content-auth.ts)
                                  ▼
                           lib/mcp/tools.ts (zod schemas + handlers)
                                  ▼
                       lib/posts.ts / lib/db.ts (existing)
```

Admin panel:

```
settings page ──> components/admin/api-keys-card.tsx
              ──> /api/admin/api-keys (GET list, POST create; session-only) and /api/admin/api-keys/[id] (DELETE revoke; session-only)
              ──> lib/api-keys.ts ──> api_keys table
```

Dependencies added: `mcp-handler`, `@modelcontextprotocol/sdk`. `zod` is already installed.

## Data model

New table `api_keys`:

| column | type | notes |
|---|---|---|
| id | uuid pk | default gen_random_uuid() |
| name | text not null | label, e.g. "Claude Code laptop" |
| key_prefix | text not null | first 8 chars of key, for display |
| key_hash | text not null unique | SHA-256 hex of the full key |
| created_at | timestamptz | default now() |
| last_used_at | timestamptz null | updated on successful auth |
| revoked_at | timestamptz null | set on revoke; revoked keys never authenticate |

Migration: `scripts/migrate-api-keys.js` + `migrate:api-keys` npm script, following `migrate-admin-security.js`.

## Key format and handling

- Format: `blog_` + 32 random bytes, base64url.
- Only the SHA-256 hash is stored. The full key is returned once, at creation, and never retrievable again.
- Verification hashes the presented key, looks up by `key_hash` where `revoked_at IS NULL` (SHA-256 hash equality; the hash is preimage-resistant, so timing leaks nothing useful).
- `last_used_at` is updated on success (best-effort; failure to update must not fail the request).

## Auth path

- `lib/api-keys.ts`: `createApiKey`, `listApiKeys`, `revokeApiKey`, `verifyApiKey`.
- `requireContentAccess` (lib/content-auth.ts) checks, in order: admin session, DB key, legacy `BLOG_WRITE_API_KEY`. Existing REST routes therefore accept panel-issued keys.
- `/api/mcp` accepts **API keys only** (DB key or legacy env key), not session cookies. Missing/invalid key → 401 before any tool runs. If no DB keys exist and the env key is unset, the endpoint still returns 401 (not 503) for unauthenticated requests.
- `/api/admin/api-keys` is **session-only**. API keys cannot create or revoke keys.
- Pre-implementation: run GitNexus impact analysis on `requireContentAccess` and report blast radius (per CLAUDE.md).

## Admin UI

`components/admin/api-keys-card.tsx`, mounted from `app/admin/settings/page.tsx` (the page is already ~357 lines; do not grow it inline). Features:

- Create key by name; show the key once with a copy button and a "won't be shown again" notice.
- List keys: name, prefix, created, last used, revoked state.
- Revoke with confirmation.
- Show the MCP endpoint URL and a ready-to-paste command:
  `claude mcp add --transport http blog https://<site>/api/mcp --header "Authorization: Bearer <key>"`

## MCP tools (v1)

| tool | input | behavior |
|---|---|---|
| `create_post` | title, content, excerpt?, slug?, published? (default false) | wraps `insertPost`; returns `{id, slug, published}` |
| `add_translation` | post_id, locale_code, title, content, excerpt?, slug?, seo_title?, seo_description?, seo_keywords?, faq_suggestions? | upserts into `post_translations` on `(post_id, locale_code)`, same semantics as the REST route |
| `update_post` | id, title?, content?, excerpt?, published? | partial update; used to publish drafts |
| `list_posts` | published?, limit? | id, title, slug, published, and locales with translations (drafts included) |
| `list_languages` | none | translation language codes from `SUPPORTED_LANGUAGES`, excluding `en` (the base language) |

### Behaviors that need care

- **Locale normalization:** translations are stored by locale (`es-ES`, `pt-BR`), but agents will likely send short codes (`es`). `add_translation` accepts either form, normalizes against `SUPPORTED_LANGUAGES`, and rejects unknown values with an error listing valid codes.
- **Non-Latin slugs:** `slugifyPostTitle` strips non-ASCII, so ar/zh/ja/ko titles collapse to the fallback `post`. When a translation slug is not supplied (or slugifies to the fallback), default to `<base-post-slug>-<lang>`.
- **Base language:** `en` is the original language of every post and is never a translation target (the admin UI, public routes and sitemap all assume this). `add_translation` rejects it and points to `update_post`.
- **Missing post:** `add_translation` / `update_post` return a clear "post not found" error rather than a DB foreign-key failure.

## Errors

Tool failures return MCP `isError` results with a short, readable message. Internals are logged server-side and not leaked to the client.

## Testing

- Add Vitest (repo has no test runner) for pure logic: locale normalization, translation slug fallback, tool input schemas, key generation/hash format.
- Manual end-to-end against the dev server (MCP Inspector or curl): 401 with no/invalid/revoked key; create draft; add `es` translation using the short code; add an `ar` translation without slug; publish via `update_post`; `list_posts` shows locales.
- Verify the legacy `BLOG_WRITE_API_KEY` still authenticates, and that a revoked panel key stops working.

## Out of scope

- Delete tools, server-side Gemini translation, per-key scopes/permissions, rate limiting, stdio transport.
- Removing `BLOG_WRITE_API_KEY` (follow-up once callers migrate).
- Making `JWT_SECRET` fail closed when unset. Noted risk: admin sessions are signed with a hardcoded default if the env var is missing, and sessions gate key creation. Confirm `JWT_SECRET` is set in production.
