# MCP Server for Admin Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let agents publish blog posts (and translations) through a remote MCP endpoint at `/api/mcp`, authenticated with API keys created and revoked in the admin panel.

**Architecture:** A stateless `mcp-handler` route (`app/api/mcp/route.ts`) authenticates a bearer key, then exposes five tools defined in `lib/mcp/tools.ts` that call the existing `lib/posts.ts` / `lib/db.ts` directly. API keys live in a new `api_keys` table (SHA-256 hashed), managed by session-only admin routes and a settings-page card. `requireContentAccess` gains DB-key lookup so existing REST routes accept panel keys too; `BLOG_WRITE_API_KEY` remains a legacy fallback.

**Tech Stack:** Next.js 16 (App Router, Node runtime), Neon serverless Postgres (`sql` tagged template from `lib/db.ts`), `mcp-handler`, `@modelcontextprotocol/sdk`, `zod` 3.25 (already installed), Vitest (new), pnpm.

**Spec:** `docs/superpowers/specs/2026-10-06-mcp-server-design.md`

## Global Constraints

- Transport: remote HTTP MCP endpoint at `/api/mcp`; no stdio entry point.
- Translation: the agent supplies translated text; the server only stores it. No Gemini call in the MCP path.
- Keys: format `blog_` + 32 random bytes base64url; only the SHA-256 hash is stored; full key shown once at creation.
- `/api/mcp` accepts API keys only (DB key or legacy `BLOG_WRITE_API_KEY`), never session cookies; unauthenticated requests get 401 before any tool runs.
- `/api/admin/api-keys*` is session-only; API keys must not be able to create or revoke keys.
- `create_post` defaults to `published: false`.
- Locale codes are stored as locale (`es-ES`, `pt-BR`, `en`); `add_translation` accepts short code or locale and normalizes against `SUPPORTED_LANGUAGES`.
- Non-Latin translation slugs default to `<base-post-slug>-<lang>`.
- Tool failures return MCP `isError` results with a short message; internals are logged, not leaked.
- No new env vars. `BLOG_WRITE_API_KEY` keeps working.
- Out of scope: delete tools, server-side Gemini translation, per-key scopes, rate limiting, stdio, making `JWT_SECRET` fail closed.
- Repo conventions: no semicolons, double quotes, 2-space indent, `@/` import alias, `console.error("[v0] ...")`-style logging in routes.
- Before editing `requireContentAccess`, run `gitnexus_impact({target: "requireContentAccess", direction: "upstream"})` and report the result (CLAUDE.md). Before each commit run `gitnexus_detect_changes({scope: "staged"})`.

## Review Focus

1. A **revoked** panel key must get 401 on both `/api/mcp` and REST routes (Task 1 `verifyApiKey` test, Task 2 auth tests, Task 7 e2e).
2. If the `api_keys` table is missing or the DB is down, auth must **fail closed for panel keys but not crash**, and the legacy env key must still work (Task 2 test).
3. `add_translation` with short/odd-case locale (`es`, `ES-es`, `pt_br`) or an unknown one (`xx`) (Task 5 tests).
4. Arabic/CJK translation title with no slug must not produce an empty or generic `post` slug (Task 5 tests).
5. `update_post` with only `published: true` must **not wipe** title/content (the existing REST PATCH does); with no fields it must error (Task 6 tests). Also: non-UUID `post_id` returns a clean validation error, not a DB 500 (Task 6 schema test).

---

## File Structure

| File | Responsibility |
|---|---|
| `vitest.config.ts` (create) | Test runner config with `@/` alias |
| `scripts/migrate-api-keys.js` (create) | Creates `api_keys` table |
| `lib/api-keys.ts` (create) | Key generation/hash + DB CRUD + `verifyApiKey` |
| `lib/content-auth.ts` (modify) | Adds `requireApiKeyAccess`; `requireContentAccess` uses it |
| `app/api/admin/api-keys/route.ts` (create) | GET list, POST create (session-only) |
| `app/api/admin/api-keys/[id]/route.ts` (create) | DELETE revoke (session-only) |
| `components/admin/api-keys-card.tsx` (create) | Admin UI card |
| `app/admin/settings/page.tsx` (modify) | Mount the card |
| `lib/mcp/locales.ts` (create) | `normalizeLocale`, `supportedLocaleList`, `translationSlug` |
| `lib/mcp/tools.ts` (create) | Zod shapes, handlers, `registerTools` |
| `app/api/mcp/route.ts` (create) | Auth + `mcp-handler` adapter |
| `README.md` (modify) | MCP usage docs |

Spec deviation (record in spec in Task 2): the shared key check lives in `lib/content-auth.ts` (`requireApiKeyAccess`) rather than a new `lib/mcp/auth.ts`, since both REST and MCP use it.

---

### Task 1: Tooling + API key library

**Files:**
- Create: `vitest.config.ts`, `scripts/migrate-api-keys.js`, `lib/api-keys.ts`
- Test: `lib/api-keys.test.ts`
- Modify: `package.json`

**Interfaces:**
- Produces:
  - `interface ApiKeyRecord { id: string; name: string; key_prefix: string; created_at: string; last_used_at: string | null; revoked_at: string | null }`
  - `generateApiKey(): string`
  - `hashApiKey(key: string): string`
  - `createApiKey(name: string): Promise<{ record: ApiKeyRecord; key: string }>`
  - `listApiKeys(): Promise<ApiKeyRecord[]>`
  - `revokeApiKey(id: string): Promise<boolean>`
  - `verifyApiKey(key: string): Promise<boolean>`

- [ ] **Step 1: Install dependencies**

```bash
pnpm add mcp-handler @modelcontextprotocol/sdk
pnpm add -D vitest
```

- [ ] **Step 2: Add scripts and Vitest config**

In `package.json` `scripts`, add after `"lint"`:

```json
    "test": "vitest run",
    "migrate:api-keys": "node scripts/migrate-api-keys.js",
```

Create `vitest.config.ts`:

```ts
import path from "node:path"

import { defineConfig } from "vitest/config"

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules", ".next"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname) },
  },
})
```

- [ ] **Step 3: Write the failing test**

Create `lib/api-keys.test.ts`:

```ts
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
```

- [ ] **Step 4: Run test to verify it fails**

Run: `pnpm test lib/api-keys.test.ts`
Expected: FAIL — cannot resolve `@/lib/api-keys`.

- [ ] **Step 5: Implement `lib/api-keys.ts`**

```ts
import { createHash, randomBytes } from "node:crypto"

import { sql } from "@/lib/db"

export const API_KEY_PREFIX = "blog_"
const DISPLAY_PREFIX_LENGTH = 8

export interface ApiKeyRecord {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

export function generateApiKey() {
  return `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex")
}

export async function createApiKey(name: string) {
  const key = generateApiKey()

  const [record] = await sql`
    INSERT INTO api_keys (name, key_prefix, key_hash)
    VALUES (${name}, ${key.slice(0, DISPLAY_PREFIX_LENGTH)}, ${hashApiKey(key)})
    RETURNING id, name, key_prefix, created_at, last_used_at, revoked_at
  `

  return { record: record as ApiKeyRecord, key }
}

export async function listApiKeys() {
  const rows = await sql`
    SELECT id, name, key_prefix, created_at, last_used_at, revoked_at
    FROM api_keys
    ORDER BY created_at DESC
  `
  return rows as ApiKeyRecord[]
}

export async function revokeApiKey(id: string) {
  const rows = await sql`
    UPDATE api_keys
    SET revoked_at = NOW()
    WHERE id = ${id} AND revoked_at IS NULL
    RETURNING id
  `
  return rows.length > 0
}

// Lookup is by hash equality; the hash is preimage-resistant, so comparing
// it in the DB leaks nothing useful about the key.
export async function verifyApiKey(key: string) {
  if (!key.startsWith(API_KEY_PREFIX)) return false

  const rows = await sql`
    SELECT id FROM api_keys
    WHERE key_hash = ${hashApiKey(key)} AND revoked_at IS NULL
    LIMIT 1
  `
  if (rows.length === 0) return false

  try {
    await sql`UPDATE api_keys SET last_used_at = NOW() WHERE id = ${rows[0].id}`
  } catch (error) {
    console.error("[v0] Failed to update API key last_used_at:", error)
  }

  return true
}
```

- [ ] **Step 6: Run test to verify it passes**

Run: `pnpm test lib/api-keys.test.ts`
Expected: PASS (all tests).

- [ ] **Step 7: Add the migration script**

Create `scripts/migrate-api-keys.js` (mirrors `migrate-admin-security.js`):

```js
import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Running api-keys migration...")
    await sql.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`)
    await sql.query(`CREATE TABLE IF NOT EXISTS api_keys (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name TEXT NOT NULL,
      key_prefix TEXT NOT NULL,
      key_hash TEXT NOT NULL UNIQUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      last_used_at TIMESTAMP WITH TIME ZONE,
      revoked_at TIMESTAMP WITH TIME ZONE
    )`)
    console.log("Migration complete. Verifying schema...")

    const cols = await sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'api_keys'
      ORDER BY ordinal_position
    `
    console.table(cols)
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
```

- [ ] **Step 8: Run the migration (ask the user first)**

`DATABASE_URL` may point at production. **Ask the user which database to migrate and confirm before running.** Then:

Run: `node --env-file=.env.local scripts/migrate-api-keys.js`
Expected: a table of 7 columns printed (`id`, `name`, `key_prefix`, `key_hash`, `created_at`, `last_used_at`, `revoked_at`). The migration is idempotent.

- [ ] **Step 9: Commit**

```bash
git add package.json pnpm-lock.yaml vitest.config.ts scripts/migrate-api-keys.js lib/api-keys.ts lib/api-keys.test.ts docs/superpowers
git commit -m "feat: add API key storage and verification"
```

(End the message with the Co-Authored-By trailer from the session attribution reminder.)

---

### Task 2: Auth integration in `requireContentAccess`

**Files:**
- Modify: `lib/content-auth.ts`
- Test: `lib/content-auth.test.ts`
- Modify: `docs/superpowers/specs/2026-10-06-mcp-server-design.md` (spec deviation note)

**Interfaces:**
- Consumes: `verifyApiKey(key: string): Promise<boolean>` from `@/lib/api-keys`; `getSession` from `@/lib/auth`.
- Produces: `requireApiKeyAccess(request: Request): Promise<ContentAccess | null>` (API keys only: DB key, then legacy env key). `requireContentAccess` keeps its signature (session first, then `requireApiKeyAccess`). `unauthorized()` and `serviceUnavailable()` unchanged.

- [ ] **Step 1: Run impact analysis and report it**

Run `gitnexus_impact({target: "requireContentAccess", direction: "upstream"})` and report direct callers and risk to the user. The signature and return type are unchanged, so callers are not expected to break; if the result is HIGH/CRITICAL, tell the user before continuing.

- [ ] **Step 2: Write the failing test**

Create `lib/content-auth.test.ts`:

```ts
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
```

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm test lib/content-auth.test.ts`
Expected: FAIL — `requireApiKeyAccess` is not exported.

- [ ] **Step 4: Rewrite `lib/content-auth.ts`**

Replace the file contents with:

```ts
import { timingSafeEqual } from "node:crypto"

import { NextResponse } from "next/server"

import { verifyApiKey } from "@/lib/api-keys"
import { getSession, type AdminUser } from "@/lib/auth"

const AUTH_HEADER = "authorization"
const API_KEY_HEADER = "x-blog-api-key"

export type ContentAccess =
  | { kind: "session"; user: AdminUser }
  | { kind: "api-key"; user: AdminUser }

const API_KEY_USER: AdminUser = { id: "blog-api", username: "blog-api" }

function parseBearerToken(value: string | null) {
  if (!value) return null
  const match = value.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function secureEquals(left: string, right: string) {
  const leftBytes = Buffer.from(left)
  const rightBytes = Buffer.from(right)

  if (leftBytes.length !== rightBytes.length) {
    return false
  }

  return timingSafeEqual(leftBytes, rightBytes)
}

// API keys only (no session cookie). Used directly by /api/mcp.
export async function requireApiKeyAccess(request: Request): Promise<ContentAccess | null> {
  const presentedKey = (request.headers.get(API_KEY_HEADER) || parseBearerToken(request.headers.get(AUTH_HEADER)))?.trim()
  if (!presentedKey) {
    return null
  }

  try {
    if (await verifyApiKey(presentedKey)) {
      return { kind: "api-key", user: API_KEY_USER }
    }
  } catch (error) {
    // Table missing or DB down: panel keys fail closed, legacy key below still works.
    console.error("[v0] API key verification failed:", error)
  }

  const legacyKey = process.env.BLOG_WRITE_API_KEY?.trim()
  if (legacyKey && secureEquals(presentedKey, legacyKey)) {
    return { kind: "api-key", user: API_KEY_USER }
  }

  return null
}

export async function requireContentAccess(request: Request): Promise<ContentAccess | null> {
  const session = await getSession()
  if (session) {
    return { kind: "session", user: session }
  }

  return requireApiKeyAccess(request)
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 })
}

export function serviceUnavailable(message: string) {
  return NextResponse.json({ error: message }, { status: 503 })
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm test lib/content-auth.test.ts`
Expected: PASS (all tests).

- [ ] **Step 6: Record the spec deviation**

In `docs/superpowers/specs/2026-10-06-mcp-server-design.md`:
- In the Architecture diagram and "Auth path" section, replace `lib/mcp/auth.ts (verifyApiKey)` / "a new `lib/mcp/auth.ts`" wording so it says the shared check is `requireApiKeyAccess` in `lib/content-auth.ts`.
- In "Key format and handling", replace "compares in constant time" with "looks up by SHA-256 hash equality (preimage-resistant, so timing leaks nothing useful)".
- In the Admin panel diagram and "Admin UI" section, change the revoke endpoint to `DELETE /api/admin/api-keys/[id]` (path param instead of a body).

- [ ] **Step 7: Typecheck**

Run: `pnpm exec tsc --noEmit`
Expected: no new errors (pre-existing errors, if any, are unchanged — note them rather than fixing).

- [ ] **Step 8: Commit**

```bash
git add lib/content-auth.ts lib/content-auth.test.ts docs/superpowers/specs
git commit -m "feat: accept panel-issued API keys in content auth"
```

---

### Task 3: Admin API routes (session-only)

**Files:**
- Create: `app/api/admin/api-keys/route.ts`, `app/api/admin/api-keys/[id]/route.ts`
- Test: `app/api/admin/api-keys/route.test.ts`

**Interfaces:**
- Consumes: `getSession` from `@/lib/auth`; `createApiKey`, `listApiKeys`, `revokeApiKey` from `@/lib/api-keys`.
- Produces (HTTP):
  - `GET /api/admin/api-keys` → `200 ApiKeyRecord[]`
  - `POST /api/admin/api-keys` body `{ name: string }` → `201 { key: string; record: ApiKeyRecord }`
  - `DELETE /api/admin/api-keys/[id]` → `200 { success: true }`
  - All: `401` without an admin session (API keys are not accepted).

- [ ] **Step 1: Write the failing test**

Create `app/api/admin/api-keys/route.test.ts`:

```ts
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test app/api/admin/api-keys/route.test.ts`
Expected: FAIL — route modules not found.

- [ ] **Step 3: Implement the collection route**

Create `app/api/admin/api-keys/route.ts`:

```ts
import { NextResponse } from "next/server"

import { createApiKey, listApiKeys } from "@/lib/api-keys"
import { getSession } from "@/lib/auth"

const MAX_NAME_LENGTH = 80

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

export async function GET() {
  const session = await getSession()
  if (!session) return unauthorized()

  try {
    return NextResponse.json(await listApiKeys())
  } catch (error) {
    console.error("[v0] Error listing API keys:", error)
    return NextResponse.json({ error: "Failed to load API keys" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) return unauthorized()

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const name = typeof (body as { name?: unknown })?.name === "string" ? (body as { name: string }).name.trim() : ""
  if (!name || name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: `Name is required (max ${MAX_NAME_LENGTH} characters)` }, { status: 400 })
  }

  try {
    const { key, record } = await createApiKey(name)
    return NextResponse.json({ key, record }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[v0] Error creating API key:", error)
    return NextResponse.json({ error: "Failed to create API key" }, { status: 500 })
  }
}
```

- [ ] **Step 4: Implement the revoke route**

Create `app/api/admin/api-keys/[id]/route.ts`:

```ts
import { NextResponse } from "next/server"

import { revokeApiKey } from "@/lib/api-keys"
import { getSession } from "@/lib/auth"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid key id" }, { status: 400 })
  }

  try {
    const revoked = await revokeApiKey(id)
    if (!revoked) {
      return NextResponse.json({ error: "Key not found or already revoked" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error revoking API key:", error)
    return NextResponse.json({ error: "Failed to revoke API key" }, { status: 500 })
  }
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `pnpm test app/api/admin/api-keys/route.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add app/api/admin/api-keys
git commit -m "feat: add session-only admin API for API keys"
```

---

### Task 4: Admin UI card

**Files:**
- Create: `components/admin/api-keys-card.tsx`
- Modify: `app/admin/settings/page.tsx` (import at top; mount between the credentials card `</div>` and the `{/* Recovery link */}` comment, currently ~line 343)

**Interfaces:**
- Consumes: the three admin HTTP endpoints from Task 3 (`ApiKeyRecord` JSON shape).
- Produces: `export function ApiKeysCard(): JSX.Element` (no props).

- [ ] **Step 1: Create the component**

Create `components/admin/api-keys-card.tsx`:

```tsx
"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Check, Copy, KeyRound } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface ApiKeyRow {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never"
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0" aria-label={label}>
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      <span className="ml-1.5">{copied ? "Copied" : "Copy"}</span>
    </Button>
  )
}

export function ApiKeysCard() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [endpoint, setEndpoint] = useState("https://<your-site>/api/mcp")

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/api-keys")
      if (!res.ok) throw new Error("Failed to load API keys")
      setKeys(await res.json())
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load API keys")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setEndpoint(`${window.location.origin}/api/mcp`)
    load()
  }, [load])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setError("")
    setCreating(true)
    try {
      const res = await fetch("/api/admin/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create API key")
      setNewKey(data.key)
      setName("")
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key")
    } finally {
      setCreating(false)
    }
  }

  async function handleRevoke(id: string) {
    if (confirmingId !== id) {
      setConfirmingId(id)
      return
    }
    setError("")
    try {
      const res = await fetch(`/api/admin/api-keys/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to revoke API key")
      setConfirmingId(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke API key")
    }
  }

  const command = `claude mcp add --transport http blog ${endpoint} --header "Authorization: Bearer ${newKey ?? "<your-key>"}"`

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden mt-8">
      <div className="px-8 pt-8 pb-6 border-b border-neutral-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-neutral-900 flex items-center justify-center">
            <KeyRound className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-neutral-900">API Keys</h2>
            <p className="text-xs text-neutral-500">Let agents publish posts through the MCP server.</p>
          </div>
        </div>
      </div>

      <div className="px-8 py-6 space-y-6">
        <form onSubmit={handleCreate} className="flex items-end gap-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="api-key-name" className="text-sm font-medium text-neutral-700">
              Key name
            </Label>
            <Input
              id="api-key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Claude Code laptop"
              maxLength={80}
              required
            />
          </div>
          <Button type="submit" disabled={creating || !name.trim()} className="bg-neutral-900 hover:bg-neutral-700 text-white">
            {creating ? "Creating..." : "Create key"}
          </Button>
        </form>

        {newKey && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-2">
            <p className="text-xs font-medium text-amber-800">Copy this key now. It won&apos;t be shown again.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded bg-white border border-amber-200 px-2 py-1.5 text-xs">{newKey}</code>
              <CopyButton value={newKey} label="Copy API key" />
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setNewKey(null)}>
              I&apos;ve saved it
            </Button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}

        <div className="space-y-2">
          {loading && <p className="text-sm text-neutral-400">Loading...</p>}
          {!loading && keys.length === 0 && <p className="text-sm text-neutral-400">No API keys yet.</p>}
          {keys.map((key) => (
            <div
              key={key.id}
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                key.revoked_at ? "border-neutral-100 bg-neutral-50 text-neutral-400" : "border-neutral-200"
              }`}
            >
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {key.name} {key.revoked_at && <span className="text-xs font-normal">(revoked)</span>}
                </p>
                <p className="text-xs text-neutral-500">
                  <code>{key.key_prefix}…</code> · created {formatDate(key.created_at)} · last used {formatDate(key.last_used_at)}
                </p>
              </div>
              {!key.revoked_at && (
                <Button
                  type="button"
                  variant={confirmingId === key.id ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => handleRevoke(key.id)}
                  onBlur={() => setConfirmingId(null)}
                >
                  {confirmingId === key.id ? "Confirm revoke" : "Revoke"}
                </Button>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-neutral-100 pt-5 space-y-2">
          <p className="text-xs font-medium text-neutral-700">MCP endpoint</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-neutral-50 border px-2 py-1.5 text-xs">{endpoint}</code>
            <CopyButton value={endpoint} label="Copy MCP endpoint" />
          </div>
          <p className="text-xs font-medium text-neutral-700 pt-2">Add to Claude Code</p>
          <div className="flex items-start gap-2">
            <code className="flex-1 break-all rounded bg-neutral-50 border px-2 py-1.5 text-xs">{command}</code>
            <CopyButton value={command} label="Copy command" />
          </div>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Mount it on the settings page**

In `app/admin/settings/page.tsx`, add to the imports:

```tsx
import { ApiKeysCard } from "@/components/admin/api-keys-card"
```

and insert `<ApiKeysCard />` directly before the `{/* Recovery link */}` comment (after the credentials card's closing `</div>`).

- [ ] **Step 3: Typecheck**

Run: `pnpm exec tsc --noEmit`
Expected: no new errors. (`Button` variants `outline`, `ghost`, `destructive` and `size="sm"` exist in shadcn's button; if `tsc` complains, check `components/ui/button.tsx` and adjust the variant name.)

- [ ] **Step 4: Commit** (visual verification happens in Task 7)

```bash
git add components/admin/api-keys-card.tsx app/admin/settings/page.tsx
git commit -m "feat: add API keys card to admin settings"
```

---

### Task 5: Locale + slug helpers

**Files:**
- Create: `lib/mcp/locales.ts`
- Test: `lib/mcp/locales.test.ts`

**Interfaces:**
- Consumes: `SUPPORTED_LANGUAGES` from `@/lib/types`; `slugifyPostTitle(title: string, fallback?: string): string` from `@/lib/posts`.
- Produces:
  - `normalizeLocale(input: string): string | null` — returns the stored locale (`"es-ES"`) or `null`.
  - `supportedLocaleList(): string` — e.g. `"en, es-ES (es), fr-FR (fr), ..."`.
  - `translationSlug(args: { slug?: string; title: string; baseSlug: string; locale: string }): string`

- [ ] **Step 1: Write the failing test**

Create `lib/mcp/locales.test.ts`:

```ts
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { normalizeLocale, supportedLocaleList, translationSlug } from "@/lib/mcp/locales"

describe("normalizeLocale", () => {
  it.each([
    ["es", "es-ES"],
    ["es-ES", "es-ES"],
    ["ES-es", "es-ES"],
    ["pt_br", "pt-BR"],
    [" ar ", "ar-SA"],
    ["en", "en"],
    ["ja", "ja-JP"],
  ])("maps %j to %j", (input, expected) => {
    expect(normalizeLocale(input)).toBe(expected)
  })

  it.each([["xx"], [""], ["   "], ["es-MX"], ["english"]])("returns null for %j", (input) => {
    expect(normalizeLocale(input)).toBeNull()
  })
})

describe("supportedLocaleList", () => {
  it("lists every locale with its short code", () => {
    const list = supportedLocaleList()
    expect(list).toContain("es-ES (es)")
    expect(list).toContain("en")
    expect(list).toContain("ko-KR (ko)")
  })
})

describe("translationSlug", () => {
  const base = { baseSlug: "my-post", locale: "es-ES" }

  it("slugifies a Latin-script translated title", () => {
    expect(translationSlug({ ...base, title: "Mi Artículo Genial" })).toBe("mi-articulo-genial")
  })

  it("prefers a supplied slug and normalizes it", () => {
    expect(translationSlug({ ...base, title: "Ignored", slug: "Mi Slug!" })).toBe("mi-slug")
  })

  it.each([
    ["ar-SA", "مرحبا بالعالم", "my-post-ar"],
    ["zh-CN", "你好世界", "my-post-zh"],
    ["ja-JP", "こんにちは", "my-post-ja"],
    ["ko-KR", "안녕하세요", "my-post-ko"],
  ])("falls back to <base>-<lang> for non-Latin title (%s)", (locale, title, expected) => {
    expect(translationSlug({ baseSlug: "my-post", locale, title })).toBe(expected)
  })

  it("falls back when a supplied slug is entirely non-Latin", () => {
    expect(translationSlug({ baseSlug: "my-post", locale: "ar-SA", title: "مرحبا", slug: "مرحبا" })).toBe("my-post-ar")
  })

  it("falls back when the title is only punctuation", () => {
    expect(translationSlug({ ...base, title: "???" })).toBe("my-post-es")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test lib/mcp/locales.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `lib/mcp/locales.ts`**

```ts
import { slugifyPostTitle } from "@/lib/posts"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

export function normalizeLocale(input: string) {
  const value = input.trim().toLowerCase().replace(/_/g, "-")
  if (!value) return null

  const match = SUPPORTED_LANGUAGES.find((lang) => lang.code === value || lang.locale.toLowerCase() === value)
  return match?.locale ?? null
}

export function supportedLocaleList() {
  return SUPPORTED_LANGUAGES.map((lang) => (lang.locale === lang.code ? lang.locale : `${lang.locale} (${lang.code})`)).join(", ")
}

export function translationSlug({
  slug,
  title,
  baseSlug,
  locale,
}: {
  slug?: string
  title: string
  baseSlug: string
  locale: string
}) {
  // slugifyPostTitle strips non-ASCII; an empty fallback tells us nothing usable was left.
  const candidate = slugifyPostTitle(slug?.trim() || title, "")
  if (candidate) return candidate

  const code = SUPPORTED_LANGUAGES.find((lang) => lang.locale === locale)?.code ?? locale
  return `${baseSlug}-${code}`
}
```

Note: if `slug` is supplied but slugifies to empty, the title is **not** tried (spec: supplied slug wins; the fallback handles it). The "falls back when a supplied slug is entirely non-Latin" test pins this.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test lib/mcp/locales.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/mcp/locales.ts lib/mcp/locales.test.ts
git commit -m "feat: add MCP locale and translation slug helpers"
```

---

### Task 6: MCP tools

**Files:**
- Create: `lib/mcp/tools.ts`
- Test: `lib/mcp/tools.test.ts`

**Interfaces:**
- Consumes: `sql` from `@/lib/db`; `insertPost(input)` from `@/lib/posts`; `normalizeLocale`, `supportedLocaleList`, `translationSlug` from `@/lib/mcp/locales`; `SUPPORTED_LANGUAGES` from `@/lib/types`; `McpServer` type from `@modelcontextprotocol/sdk/server/mcp.js`.
- Produces:
  - `type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }`
  - Zod shapes: `createPostShape`, `addTranslationShape`, `updatePostShape`, `listPostsShape`
  - Handlers: `createPost`, `addTranslation`, `updatePost`, `listPosts`, `listLanguages` (each `(args) => Promise<ToolResult>`)
  - `registerTools(server: McpServer): void` — registers `create_post`, `add_translation`, `update_post`, `list_posts`, `list_languages`, each wrapped so thrown errors become generic `isError` results.

- [ ] **Step 1: Write the failing test**

Create `lib/mcp/tools.test.ts`:

```ts
import { beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/posts", async () => {
  const actual = await vi.importActual<typeof import("@/lib/posts")>("@/lib/posts")
  return { ...actual, insertPost: vi.fn() }
})

import { sql } from "@/lib/db"
import { insertPost } from "@/lib/posts"
import {
  addTranslation,
  addTranslationShape,
  createPost,
  createPostShape,
  listLanguages,
  listPosts,
  listPostsShape,
  registerTools,
  updatePost,
  updatePostShape,
} from "@/lib/mcp/tools"

const sqlMock = vi.mocked(sql)
const insertPostMock = vi.mocked(insertPost)

const valuesOf = (call: number) => sqlMock.mock.calls[call].slice(1)
const textOf = (result: { content: { text: string }[] }) => result.content[0].text
const UUID = "123e4567-e89b-12d3-a456-426614174000"

beforeEach(() => {
  sqlMock.mockReset()
  insertPostMock.mockReset()
})

describe("input schemas", () => {
  it("create_post trims, rejects blank title, and defaults published to false", () => {
    const schema = z.object(createPostShape)
    expect(schema.parse({ title: "  Hi  ", content: "body" })).toMatchObject({ title: "Hi", published: false })
    expect(schema.safeParse({ title: "   ", content: "body" }).success).toBe(false)
    expect(schema.safeParse({ title: "Hi", content: "" }).success).toBe(false)
  })

  it("add_translation requires a UUID post_id", () => {
    const schema = z.object(addTranslationShape)
    const base = { locale_code: "es", title: "t", content: "c" }
    expect(schema.safeParse({ ...base, post_id: "not-a-uuid" }).success).toBe(false)
    expect(schema.safeParse({ ...base, post_id: UUID }).success).toBe(true)
  })

  it("update_post requires a UUID id", () => {
    expect(z.object(updatePostShape).safeParse({ id: "1", title: "x" }).success).toBe(false)
  })

  it("list_posts bounds limit to 1..100", () => {
    const schema = z.object(listPostsShape)
    expect(schema.safeParse({ limit: 0 }).success).toBe(false)
    expect(schema.safeParse({ limit: 101 }).success).toBe(false)
    expect(schema.safeParse({ limit: 100 }).success).toBe(true)
    expect(schema.safeParse({}).success).toBe(true)
  })
})

describe("createPost", () => {
  it("creates a draft by default and returns id/slug/published", async () => {
    insertPostMock.mockResolvedValue({ id: UUID, slug: "hello", published: false } as never)
    const result = await createPost({ title: "Hello", content: "body", published: false })
    expect(insertPostMock).toHaveBeenCalledWith(expect.objectContaining({ title: "Hello", published: false }))
    expect(JSON.parse(textOf(result))).toEqual({ id: UUID, slug: "hello", published: false })
    expect(result.isError).toBeUndefined()
  })
})

describe("addTranslation", () => {
  const args = { post_id: UUID, locale_code: "es", title: "Mi Artículo", content: "contenido" }

  it("normalizes the short code, derives a slug, and upserts", async () => {
    sqlMock
      .mockResolvedValueOnce([{ id: UUID, slug: "my-post" }])
      .mockResolvedValueOnce([{ id: "t1", post_id: UUID, locale_code: "es-ES", slug: "mi-articulo" }])

    const result = await addTranslation(args)

    expect(result.isError).toBeUndefined()
    expect(valuesOf(1)).toContain("es-ES")
    expect(valuesOf(1)).toContain("mi-articulo")
    expect(JSON.parse(textOf(result)).locale_code).toBe("es-ES")
  })

  it("uses <base>-<lang> for an Arabic title with no slug", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, slug: "my-post" }]).mockResolvedValueOnce([{ id: "t1" }])
    await addTranslation({ ...args, locale_code: "ar", title: "مرحبا" })
    expect(valuesOf(1)).toContain("my-post-ar")
  })

  it("rejects an unsupported locale and lists valid ones without touching the DB", async () => {
    const result = await addTranslation({ ...args, locale_code: "xx" })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("es-ES (es)")
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("returns a clear error when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await addTranslation(args)
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain(UUID)
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })
})

describe("updatePost", () => {
  it("errors when no fields are provided", async () => {
    const result = await updatePost({ id: UUID })
    expect(result.isError).toBe(true)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("passes null for omitted fields so they are preserved (publish-only)", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, slug: "s", title: "T", published: true }])
    const result = await updatePost({ id: UUID, published: true })
    expect(String(sqlMock.mock.calls[0][0])).toContain("COALESCE")
    expect(valuesOf(0)).toEqual([null, null, null, true, UUID])
    expect(JSON.parse(textOf(result)).published).toBe(true)
  })

  it("allows clearing the excerpt with an empty string", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID }])
    await updatePost({ id: UUID, excerpt: "" })
    expect(valuesOf(0)).toEqual([null, null, "", null, UUID])
  })

  it("returns an error when the post does not exist", async () => {
    sqlMock.mockResolvedValueOnce([])
    const result = await updatePost({ id: UUID, title: "x" })
    expect(result.isError).toBe(true)
  })
})

describe("listPosts", () => {
  it("defaults to limit 50 with no published filter", async () => {
    sqlMock.mockResolvedValueOnce([{ id: UUID, locales: ["es-ES"] }])
    const result = await listPosts({})
    expect(valuesOf(0)).toEqual([null, null, 50])
    expect(JSON.parse(textOf(result))).toEqual([{ id: UUID, locales: ["es-ES"] }])
  })

  it("passes the published filter and limit through", async () => {
    sqlMock.mockResolvedValueOnce([])
    await listPosts({ published: false, limit: 5 })
    expect(valuesOf(0)).toEqual([false, false, 5])
  })
})

describe("listLanguages", () => {
  it("returns code, locale and name for all supported languages", async () => {
    const languages = JSON.parse(textOf(await listLanguages()))
    expect(languages).toContainEqual({ code: "es", locale: "es-ES", name: "Español" })
    expect(languages).toHaveLength(10)
  })
})

describe("registerTools", () => {
  function capture() {
    const tools = new Map<string, (args: unknown) => Promise<{ content: { text: string }[]; isError?: boolean }>>()
    const server = { tool: vi.fn((name: string, _d: string, _s: unknown, handler: never) => void tools.set(name, handler)) }
    registerTools(server as never)
    return tools
  }

  it("registers the five v1 tools", () => {
    expect([...capture().keys()].sort()).toEqual(["add_translation", "create_post", "list_languages", "list_posts", "update_post"])
  })

  it("turns thrown errors into a generic isError result without leaking internals", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    insertPostMock.mockRejectedValue(new Error("connection string postgres://secret@host"))
    const result = await capture().get("create_post")!({ title: "t", content: "c", published: false })
    expect(result.isError).toBe(true)
    expect(textOf(result)).not.toContain("secret")
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm test lib/mcp/tools.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `lib/mcp/tools.ts`**

```ts
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { z } from "zod"

import { sql } from "@/lib/db"
import { normalizeLocale, supportedLocaleList, translationSlug } from "@/lib/mcp/locales"
import { insertPost } from "@/lib/posts"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

export type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }

const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] })
const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true })

const DEFAULT_LIST_LIMIT = 50

export const createPostShape = {
  title: z.string().trim().min(1).describe("Post title"),
  content: z.string().min(1).describe("Post body in Markdown"),
  excerpt: z.string().optional().describe("Short summary shown in listings"),
  slug: z.string().optional().describe("URL slug; generated from the title if omitted"),
  published: z.boolean().default(false).describe("Publish immediately. Defaults to false (draft)."),
}

export const addTranslationShape = {
  post_id: z.string().uuid().describe("ID of the post being translated (from create_post or list_posts)"),
  locale_code: z.string().min(1).describe("Target language, e.g. 'es' or 'es-ES'. See list_languages."),
  title: z.string().trim().min(1).describe("Translated title"),
  content: z.string().min(1).describe("Translated body in Markdown"),
  excerpt: z.string().optional(),
  slug: z.string().optional().describe("Translated slug; derived from the title if omitted"),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  seo_keywords: z.array(z.string()).optional(),
  faq_suggestions: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
}

export const updatePostShape = {
  id: z.string().uuid().describe("Post ID"),
  title: z.string().trim().min(1).optional(),
  content: z.string().min(1).optional(),
  excerpt: z.string().optional(),
  published: z.boolean().optional().describe("Set true to publish a draft"),
}

export const listPostsShape = {
  published: z.boolean().optional().describe("Filter by published state; omit for all posts"),
  limit: z.number().int().min(1).max(100).optional().describe(`Max posts to return (default ${DEFAULT_LIST_LIMIT})`),
}

export async function createPost(args: z.infer<z.ZodObject<typeof createPostShape>>) {
  const post = await insertPost({
    title: args.title,
    content: args.content,
    excerpt: args.excerpt,
    slug: args.slug,
    published: args.published,
  })
  return ok({ id: post.id, slug: post.slug, published: post.published })
}

export async function addTranslation(args: z.infer<z.ZodObject<typeof addTranslationShape>>) {
  const locale = normalizeLocale(args.locale_code)
  if (!locale) {
    return fail(`Unsupported locale_code "${args.locale_code}". Supported: ${supportedLocaleList()}`)
  }

  const [post] = await sql`SELECT id, slug FROM posts WHERE id = ${args.post_id}`
  if (!post) {
    return fail(`Post not found: ${args.post_id}`)
  }

  const slug = translationSlug({ slug: args.slug, title: args.title, baseSlug: post.slug, locale })
  const faq = args.faq_suggestions ? JSON.stringify(args.faq_suggestions) : null

  const [translation] = await sql`
    INSERT INTO post_translations
      (post_id, locale_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords, faq_suggestions)
    VALUES
      (${args.post_id}, ${locale}, ${args.title}, ${args.content}, ${args.excerpt || ""}, ${slug}, ${args.seo_title || null}, ${args.seo_description || null}, ${args.seo_keywords || null}, ${faq})
    ON CONFLICT (post_id, locale_code)
    DO UPDATE SET
      title = ${args.title},
      content = ${args.content},
      excerpt = ${args.excerpt || ""},
      slug = ${slug},
      seo_title = ${args.seo_title || null},
      seo_description = ${args.seo_description || null},
      seo_keywords = ${args.seo_keywords || null},
      faq_suggestions = ${faq},
      updated_at = NOW()
    RETURNING id, post_id, locale_code, slug, updated_at
  `
  return ok(translation)
}

export async function updatePost(args: z.infer<z.ZodObject<typeof updatePostShape>>) {
  const { id, title, content, excerpt, published } = args
  if ([title, content, excerpt, published].every((value) => value === undefined)) {
    return fail("Provide at least one of: title, content, excerpt, published")
  }

  // COALESCE keeps untouched fields (the REST PATCH route overwrites everything).
  const [post] = await sql`
    UPDATE posts
    SET title = COALESCE(${title ?? null}, title),
        content = COALESCE(${content ?? null}, content),
        excerpt = COALESCE(${excerpt ?? null}, excerpt),
        published = COALESCE(${published ?? null}, published),
        updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, slug, title, published
  `
  if (!post) {
    return fail(`Post not found: ${id}`)
  }
  return ok(post)
}

export async function listPosts(args: z.infer<z.ZodObject<typeof listPostsShape>>) {
  const published = args.published ?? null
  const limit = args.limit ?? DEFAULT_LIST_LIMIT

  const posts = await sql`
    SELECT p.id, p.title, p.slug, p.published, p.created_at,
           ARRAY(SELECT pt.locale_code FROM post_translations pt WHERE pt.post_id = p.id ORDER BY pt.locale_code) AS locales
    FROM posts p
    WHERE (${published}::boolean IS NULL OR p.published = ${published}::boolean)
    ORDER BY p.created_at DESC
    LIMIT ${limit}
  `
  return ok(posts)
}

export async function listLanguages() {
  return ok(SUPPORTED_LANGUAGES.map(({ code, locale, name }) => ({ code, locale, name })))
}

function safe<A>(name: string, handler: (args: A) => Promise<ToolResult>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return await handler(args)
    } catch (error) {
      console.error(`[v0] MCP tool ${name} failed:`, error)
      return fail(`${name} failed due to a server error`)
    }
  }
}

export function registerTools(server: McpServer) {
  server.tool(
    "create_post",
    "Create a blog post. Defaults to a draft; set published=true to publish immediately.",
    createPostShape,
    safe("create_post", createPost),
  )
  server.tool(
    "add_translation",
    "Add or replace a translation of a post. You supply the translated text; the server only stores it.",
    addTranslationShape,
    safe("add_translation", addTranslation),
  )
  server.tool(
    "update_post",
    "Update fields of an existing post (only the fields you pass change). Use published=true to publish a draft.",
    updatePostShape,
    safe("update_post", updatePost),
  )
  server.tool(
    "list_posts",
    "List posts with the locales that already have translations.",
    listPostsShape,
    safe("list_posts", listPosts),
  )
  server.tool(
    "list_languages",
    "List supported translation languages (code and stored locale).",
    {},
    safe("list_languages", async () => listLanguages()),
  )
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm test lib/mcp/tools.test.ts`
Expected: PASS. If `server.tool` typing complains in `tsc` (SDK versions differ: older `tool(name, description, shape, cb)`, newer prefers `registerTool`), check `node_modules/@modelcontextprotocol/sdk/dist/**/server/mcp.d.ts` and adapt `registerTools` and the capture helper in the test to the installed overload; keep handler/shape exports unchanged.

- [ ] **Step 5: Typecheck**

Run: `pnpm exec tsc --noEmit`
Expected: no new errors.

- [ ] **Step 6: Commit**

```bash
git add lib/mcp/tools.ts lib/mcp/tools.test.ts
git commit -m "feat: add MCP tools for posts and translations"
```

---

### Task 7: MCP route, docs, and end-to-end verification

**Files:**
- Create: `app/api/mcp/route.ts`
- Modify: `README.md`

**Interfaces:**
- Consumes: `requireApiKeyAccess`, `unauthorized` from `@/lib/content-auth`; `registerTools` from `@/lib/mcp/tools`; `createMcpHandler` from `mcp-handler`.
- Produces: `GET`/`POST`/`DELETE` handlers at `/api/mcp` (Streamable HTTP, stateless, API-key auth).

- [ ] **Step 1: Check the installed `mcp-handler` API**

Read `node_modules/mcp-handler/README.md` and its `.d.ts` to confirm `createMcpHandler(initializeServer, serverOptions, config)` option names (`basePath`, `maxDuration`, `disableSse`, `verboseLogs`). If an option below doesn't exist in the installed version, drop it; the path must still resolve to `/api/mcp`.

- [ ] **Step 2: Create the route**

Create `app/api/mcp/route.ts`:

```ts
import { createMcpHandler } from "mcp-handler"

import { requireApiKeyAccess, unauthorized } from "@/lib/content-auth"
import { registerTools } from "@/lib/mcp/tools"

export const maxDuration = 60

const mcpHandler = createMcpHandler(
  (server) => {
    registerTools(server)
  },
  {},
  { basePath: "/api", maxDuration: 60, disableSse: true },
)

// API keys only: no session cookie, 401 before any MCP processing.
async function handler(request: Request) {
  const access = await requireApiKeyAccess(request)
  if (!access) {
    return unauthorized()
  }

  return mcpHandler(request)
}

export { handler as GET, handler as POST, handler as DELETE }
```

- [ ] **Step 3: Typecheck and build**

Run: `pnpm exec tsc --noEmit && pnpm build`
Expected: both succeed; the build output lists `/api/mcp`, `/api/admin/api-keys`, `/api/admin/api-keys/[id]`.

- [ ] **Step 4: Full test run**

Run: `pnpm test`
Expected: all test files pass.

- [ ] **Step 5: Verify the admin UI and mint a key**

Confirm with the user which database the dev server uses (Task 1 Step 8 already did this). Start the dev server in the background (`pnpm dev`), open `/admin/settings` (log in as admin), and with a browser tool or the user:
1. Create a key named `e2e-test`. Expected: the amber banner shows `blog_...` once with a Copy button; the list shows prefix, "Never" for last used.
2. Reload. Expected: the full key is gone; the row remains.
3. Save the key in a shell variable for the next step (`KEY=blog_...`); never commit it.

- [ ] **Step 6: Verify the MCP endpoint with curl**

```bash
H=(-H 'content-type: application/json' -H 'accept: application/json, text/event-stream')
URL=http://localhost:3000/api/mcp

# 1. No key -> 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST $URL "${H[@]}" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# 2. Wrong key -> 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST $URL "${H[@]}" -H 'authorization: Bearer blog_wrong' -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# 3. Valid key -> lists 5 tools
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# 4. Create a draft
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"create_post","arguments":{"title":"MCP smoke test","content":"Hello"}}}'
```

Expected: `401`, `401`, a JSON/SSE body containing `create_post`, `add_translation`, `update_post`, `list_posts`, `list_languages`; then a result with `published: false` and an `id`. If the server requires an `initialize` handshake first in this `mcp-handler` version, send `{"jsonrpc":"2.0","id":0,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}` before steps 3–4.

Then, with `ID` from step 4:

```bash
# 5. Short-code translation (es) and Arabic without slug
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d "{\"jsonrpc\":\"2.0\",\"id\":3,\"method\":\"tools/call\",\"params\":{\"name\":\"add_translation\",\"arguments\":{\"post_id\":\"$ID\",\"locale_code\":\"es\",\"title\":\"Prueba de humo\",\"content\":\"Hola\"}}}"
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d "{\"jsonrpc\":\"2.0\",\"id\":4,\"method\":\"tools/call\",\"params\":{\"name\":\"add_translation\",\"arguments\":{\"post_id\":\"$ID\",\"locale_code\":\"ar\",\"title\":\"مرحبا\",\"content\":\"مرحبا\"}}}"

# 6. Publish via update_post, then list
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d "{\"jsonrpc\":\"2.0\",\"id\":5,\"method\":\"tools/call\",\"params\":{\"name\":\"update_post\",\"arguments\":{\"id\":\"$ID\",\"published\":true}}}"
curl -s -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d '{"jsonrpc":"2.0","id":6,"method":"tools/call","params":{"name":"list_posts","arguments":{"limit":5}}}'
```

Expected: the `es` result has `locale_code: "es-ES"`, slug `prueba-de-humo`; the `ar` result has `locale_code: "ar-SA"` and slug `mcp-smoke-test-ar` (`<base-slug>-ar`); `update_post` returns `published: true` with the title unchanged; `list_posts` shows the post with `"locales": ["ar-SA","es-ES"]`.

- [ ] **Step 7: Verify the REST path accepts panel keys, then revoke**

```bash
# Panel key works on a REST route
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/api/posts -H "authorization: Bearer $KEY"   # 200

# Revoke in the UI (click Revoke, then Confirm revoke), then:
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/api/posts -H "authorization: Bearer $KEY"   # 401
curl -s -o /dev/null -w '%{http_code}\n' -X POST $URL "${H[@]}" -H "authorization: Bearer $KEY" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'   # 401
```

Expected: `200`, then `401`, `401`. If `BLOG_WRITE_API_KEY` is set locally, also confirm it still returns `200` on `/api/posts`.

- [ ] **Step 8: Clean up test data**

Delete the smoke-test post (translations cascade) via the admin panel or REST with a still-valid key (create a second throwaway key if the first is revoked), then revoke that key. Stop the dev server.

- [ ] **Step 9: Document usage**

Append to `README.md`:

```markdown
## MCP server

Agents can publish posts (and translations) through a remote MCP endpoint at `/api/mcp`.

1. Run the migration once: `pnpm migrate:api-keys` (needs `DATABASE_URL`).
2. In **Admin → Settings → API Keys**, create a key. It is shown once.
3. Connect an agent, e.g. Claude Code:

   ```bash
   claude mcp add --transport http blog https://<your-site>/api/mcp \
     --header "Authorization: Bearer <your-key>"
   ```

Tools: `create_post` (drafts by default), `add_translation` (you supply the translated text; `es` and `es-ES` both work), `update_post`, `list_posts`, `list_languages`.

Panel keys also work on the REST content routes. `BLOG_WRITE_API_KEY` still works as a legacy key.
```

- [ ] **Step 10: Final checks and commit**

Run `pnpm exec tsc --noEmit && pnpm test`, then `gitnexus_detect_changes({scope: "all"})` and confirm the changed symbols are limited to: `requireContentAccess` (+ new `requireApiKeyAccess`), the new routes/lib files, the settings page, and README/package files.

```bash
git add app/api/mcp README.md
git commit -m "feat: expose MCP server at /api/mcp"
```

After committing, re-index per CLAUDE.md: `npx gitnexus analyze` (check `.gitnexus/meta.json` `stats.embeddings`; add `--embeddings` if it is non-zero).

---

## Self-Review

**Spec coverage:** Transport/route (T7); `api_keys` table + migration + npm script (T1); key format/hash/last_used/revoked (T1); auth path incl. legacy fallback, API-key-only MCP, session-only admin (T2, T3, T7); admin UI incl. endpoint URL + `claude mcp add` command (T4); five tools (T6); locale normalization (T5, T6); non-Latin slugs (T5, T6); missing post errors (T6); `isError` + no leakage (T6); drafts by default (T6); Vitest + manual e2e incl. 401/revoked/legacy (T1, T2, T7); impact analysis and `detect_changes` (Global Constraints, T2, T7); README docs (T7). The `JWT_SECRET` risk is deliberately out of scope and noted in the spec.

**Placeholder scan:** none; every code step has full code. The only conditional instructions are the two SDK/API-version checks (`server.tool` overload in T6, `mcp-handler` options in T7), each with a concrete verification step and fallback.

**Type consistency:** `ApiKeyRecord`, `createApiKey`/`listApiKeys`/`revokeApiKey`/`verifyApiKey` (T1) match their use in T2 and T3; `requireApiKeyAccess` (T2) is used in T7; `normalizeLocale`/`supportedLocaleList`/`translationSlug` (T5) match T6; `registerTools` and the shape/handler names (T6) match T7 and the tests.

**Spec deviations:** shared auth check lives in `lib/content-auth.ts`, not `lib/mcp/auth.ts`; admin revoke endpoint is `DELETE /api/admin/api-keys/[id]` (a path param rather than a body). Both are recorded in the spec in Task 2.
