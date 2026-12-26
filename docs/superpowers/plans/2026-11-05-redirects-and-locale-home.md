# Redirect Management + Locale Homepages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix Search Console 404s (e.g. `/zh`) with DB-backed redirects editable in the admin, built-in short-locale aliases, and a homepage for each translated locale.

**Architecture:** Pure matching logic lives in `lib/redirects.ts` (aliases, path normalization, input validation). A DB layer (`lib/redirects-db.ts`) feeds an in-process 30s cache that `proxy.ts` consults, failing open. Admin CRUD goes through `app/api/redirects` and a new tab. Locale homepages are a new `app/[locale]/page.tsx`.

**Tech Stack:** Next.js 16 (App Router, `proxy.ts`), Neon raw SQL via `lib/db.ts`, shadcn/ui, vitest, pnpm.

**Spec:** `docs/superpowers/specs/2026-11-05-redirects-and-locale-home-design.md`

## Global Constraints

- Locales come from `SUPPORTED_LANGUAGES` in `lib/types.ts`; never hardcode the list. English (`/en`) is NOT a locale path and must keep returning 404.
- Redirect status: permanent = 308, temporary = 307.
- Exact-path matching only (no regex/wildcards). 404 logging is out of scope.
- Migrations are idempotent SQL run by a node script wired to a `pnpm migrate:*` entry (see `scripts/migrate-post-seo.js`).
- Admin API routes use `requireContentAccess` / `unauthorized` from `lib/content-auth.ts`.
- CLAUDE.md: before editing any existing symbol (`proxy`, admin page component) run GitNexus impact (`node .gitnexus/run.cjs impact "<symbol>" --direction upstream --repo .`) and report risk; before any commit run `node .gitnexus/run.cjs detect-changes --scope all --repo .`.
- Proxy lookups fail open: any DB error passes the request through.

## Review Focus

- Trailing slash, uppercase, and query string on the source path (`/Old-Post/?a=1`) match the stored `/old-post` and the query string is carried to the destination.
- Redirect loops: `source == destination`, and a DB redirect whose destination is itself an alias, must be rejected or not followed (no chains).
- DB unavailable: pages still render, no 500.
- Destination safety: only `/…` paths or `http(s)://` URLs; reject `//host`, `javascript:`, empty.
- Alias casing and nesting: `/zh`, `/ZH`, `/zh/posts/x?y=1` all land on the matching `zh-CN` URL with the query kept; `/zh-CN` is untouched.
- Locale homepage for an unknown locale and for `en` returns 404; a locale with no translations still renders (English fallback), not an empty page.

---

### Task 1: Pure redirect logic

**Files:**
- Create: `lib/redirects.ts`
- Test: `lib/redirects.test.ts`

**Interfaces:**
- Produces:
  - `normalizeSourcePath(input: string): string | null` — strips query/hash, lowercases, ensures leading `/`, removes trailing `/` (except root); returns `null` if empty or not a path.
  - `resolveLocaleAlias(pathname: string): string | null` — maps first segment short code (`zh`, case-insensitive) to its locale (`zh-CN`) using `SUPPORTED_LANGUAGES` (non-`en`), keeping the rest of the path; `null` if no alias applies (including when the segment is already a full locale or is `en`).
  - `type RedirectInput = { source_path: string; destination: string; permanent: boolean; enabled: boolean }`
  - `validateRedirectInput(raw: unknown): { ok: true; value: RedirectInput } | { ok: false; error: string }` — normalizes `source_path`, enforces destination rules from Review Focus, rejects `source == destination` after normalization, rejects a source that `resolveLocaleAlias` already handles.

- [ ] **Step 1: Write failing tests** in `lib/redirects.test.ts`: `normalizeSourcePath("/Old-Post/?a=1") === "/old-post"`; `normalizeSourcePath("/") === "/"`; `resolveLocaleAlias("/zh") === "/zh-CN"`; `resolveLocaleAlias("/ZH/posts/x") === "/zh-CN/posts/x"`; `resolveLocaleAlias("/zh-CN")`, `("/en")`, `("/posts/x")` are `null`; one `validateRedirectInput` case per reject rule (`//evil.com`, `javascript:alert(1)`, empty, same source/destination, alias source) plus one valid case.
- [ ] **Step 2:** Run `pnpm vitest run lib/redirects.test.ts` — expect FAIL (module missing).
- [ ] **Step 3:** Implement the four exports above in `lib/redirects.ts`.
- [ ] **Step 4:** Run `pnpm vitest run lib/redirects.test.ts` — expect all PASS.
- [ ] **Step 5:** Commit `feat: pure redirect matching and validation`.

### Task 2: Table, DB layer, admin API

**Files:**
- Create: `scripts/migrate-redirects.sql`, `scripts/migrate-redirects.js`, `lib/redirects-db.ts`, `app/api/redirects/route.ts`, `app/api/redirects/[id]/route.ts`
- Modify: `package.json` (add `"migrate:redirects": "node scripts/migrate-redirects.js"`)
- Test: `lib/redirects-db.test.ts` (mock `@/lib/db`)

**Interfaces:**
- Consumes: `validateRedirectInput`, `normalizeSourcePath`, `RedirectInput` from Task 1.
- Produces:
  - Table `redirects(id UUID PK default uuid_generate_v4(), source_path TEXT NOT NULL UNIQUE, destination TEXT NOT NULL, permanent BOOLEAN NOT NULL DEFAULT true, enabled BOOLEAN NOT NULL DEFAULT true, created_at, updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP)`.
  - `type RedirectRow = RedirectInput & { id: string; created_at: string; updated_at: string }`
  - `listRedirects(): Promise<RedirectRow[]>`, `createRedirect(v: RedirectInput): Promise<RedirectRow>`, `updateRedirect(id: string, v: RedirectInput): Promise<RedirectRow | null>`, `deleteRedirect(id: string): Promise<boolean>`
  - `getEnabledRedirectMap(): Promise<Map<string, { destination: string; permanent: boolean }>>` — keyed by `source_path`, cached in module scope for 30s; create/update/delete clear the cache.

- [ ] **Step 1:** Write `lib/redirects-db.test.ts` with a mocked `sql`: `getEnabledRedirectMap` returns only enabled rows keyed by source; a second call within 30s does not query again (use `vi.useFakeTimers`); after `createRedirect` it queries again.
- [ ] **Step 2:** Run `pnpm vitest run lib/redirects-db.test.ts` — expect FAIL.
- [ ] **Step 3:** Implement `lib/redirects-db.ts`; write the SQL migration and the node runner modeled on `scripts/migrate-post-seo.js`.
- [ ] **Step 4:** API routes: `GET`/`POST` on `/api/redirects`, `PATCH`/`DELETE` on `/api/redirects/[id]`; each starts with `requireContentAccess`, bodies pass through `validateRedirectInput` (400 with its `error`), duplicate source -> 409, missing id -> 404.
- [ ] **Step 5:** Run `pnpm vitest run lib/redirects-db.test.ts` — PASS; run `pnpm migrate:redirects` against the dev `DATABASE_URL` and confirm the table exists.
- [ ] **Step 6:** Commit `feat: redirects table, db layer and admin API`.

### Task 3: Apply redirects in the proxy

**Files:**
- Modify: `proxy.ts` (export `proxy`; run impact analysis first)
- Create: `lib/redirect-response.ts`
- Test: `lib/redirect-response.test.ts`

**Interfaces:**
- Consumes: `resolveLocaleAlias`, `normalizeSourcePath` (Task 1); `getEnabledRedirectMap` (Task 2).
- Produces: `resolveRedirect(pathname: string, search: string, lookup: () => Promise<Map<string, {destination: string; permanent: boolean}>>): Promise<{ location: string; status: 307 | 308 } | null>` — alias first (308, query preserved), then DB map by `normalizeSourcePath(pathname)`; if the lookup throws, returns `null`; never follows a second hop.

- [ ] **Step 1:** Write `lib/redirect-response.test.ts`: alias hit with query (`/zh/posts/x`, `?y=1` -> `/zh-CN/posts/x?y=1`, 308); DB hit permanent vs temporary status; destination query merged without duplicating; lookup that rejects returns `null`; no match returns `null`.
- [ ] **Step 2:** Run `pnpm vitest run lib/redirect-response.test.ts` — expect FAIL.
- [ ] **Step 3:** Implement `resolveRedirect` in `lib/redirect-response.ts`.
- [ ] **Step 4:** In `proxy.ts` make `proxy` async; call `resolveRedirect(request.nextUrl.pathname, request.nextUrl.search, getEnabledRedirectMap)` first and return `NextResponse.redirect(new URL(location, request.url), status)` on a hit; otherwise keep the existing locale-header behavior unchanged.
- [ ] **Step 5:** Run `pnpm vitest run` (all) and `pnpm build`; then with `pnpm dev`, `curl -sI localhost:3000/zh` shows `308` with `location: /zh-CN`.
- [ ] **Step 6:** Commit `feat: apply locale aliases and DB redirects in proxy`.

### Task 4: Admin "Redirects" tab

**Files:**
- Create: `components/admin/redirects-manager.tsx`
- Modify: `app/admin/page.tsx:212-227` (add a `TabsTrigger`/`TabsContent` with value `redirects`; run impact analysis on the page component first)

**Interfaces:**
- Consumes: `/api/redirects` endpoints and `RedirectRow` (Task 2).
- Produces: `RedirectsManager(): JSX.Element` — client component: table of redirects (source, destination, 308/307 badge, enabled switch, edit, delete) and an add/edit form; shows the API's validation error inline; uses existing shadcn `Table`, `Input`, `Switch`, `Button` (add via the shadcn CLI only if missing).

- [ ] **Step 1:** Implement `RedirectsManager` following the fetch/error style of `components/admin/api-keys-card.tsx`.
- [ ] **Step 2:** Add the tab in `app/admin/page.tsx`.
- [ ] **Step 3:** Run `pnpm build`, then in `pnpm dev` log in to `/admin`, add `/old-test` -> `/`, confirm `curl -sI localhost:3000/old-test` returns 308 within ~30s, toggle it off and confirm it stops redirecting.
- [ ] **Step 4:** Commit `feat: admin redirects tab`.

### Task 5: Locale homepage

**Files:**
- Create: `lib/locale-copy.ts`, `lib/locale-posts.ts`, `app/[locale]/page.tsx`
- Test: `lib/locale-copy.test.ts`, `lib/locale-posts.test.ts` (mock `@/lib/db`)

**Interfaces:**
- Consumes: `SUPPORTED_LANGUAGES`, `htmlLangAttributes`, `buildLocalizedPostUrls`/`toOgLocale` from `lib/seo`, `getSiteUrl`.
- Produces:
  - `LOCALE_COPY: Record<LocaleCode-without-en, { title: string; tagline: string; intro: string; writing: string; readMore: string; noPosts: string }>` — translations for all 9 locales. Machine-quality; flag in the PR that a native speaker should review.
  - `getLocalizedPostsPage(locale: string, opts: { page: number; pageSize?: number }): Promise<{ items: Array<{ id: string; title: string; slug: string; excerpt: string; created_at: string; translated: boolean }>; total: number; page: number; totalPages: number }>` — all published posts newest first; title/excerpt from `post_translations` for that locale when present (`translated: true`), otherwise the English row. Use the locale column name the existing locale post route queries (`locale_code`), not `language_code` from `add-translations-v4.sql`.
  - `app/[locale]/page.tsx`: default export server component; `notFound()` unless the locale is a non-English supported locale; `generateMetadata` sets title/description from `LOCALE_COPY`, canonical `/${locale}`, and `alternates.languages` for `/` plus all locales; each card links to `/${locale}/posts/${slug}` when `translated`, else `/posts/${slug}`; `?page=` pagination; `dynamic = "force-dynamic"`. Layout: hero text plus post list in the style of `app/page.tsx` (no services/FAQ sections).

- [ ] **Step 1:** Write tests: `LOCALE_COPY` has an entry with all keys non-empty for every non-`en` locale in `SUPPORTED_LANGUAGES` (and none for `en`); `getLocalizedPostsPage` maps a translated row (`translated: true`, translated title) and an untranslated one (English title, `translated: false`) and clamps an out-of-range page.
- [ ] **Step 2:** Run `pnpm vitest run lib/locale-copy.test.ts lib/locale-posts.test.ts` — expect FAIL.
- [ ] **Step 3:** Implement `lib/locale-copy.ts` and `lib/locale-posts.ts`.
- [ ] **Step 4:** Implement `app/[locale]/page.tsx` per the interface above.
- [ ] **Step 5:** Run `pnpm vitest run` and `pnpm build`; in `pnpm dev` check `/zh` redirects to `/zh-CN`, `/zh-CN` renders 200 with `<html lang="zh-CN">`, `/ar-SA` renders `dir="rtl"`, `/en` and `/xx-YY` return 404.
- [ ] **Step 6:** Commit `feat: translated locale homepages`.

### Task 6: Final verification

- [ ] **Step 1:** `pnpm vitest run && pnpm build && pnpm lint` all pass.
- [ ] **Step 2:** `node .gitnexus/run.cjs detect-changes --scope all --repo .` — resolve any `partial`/`truncated` result by re-running; report affected flows.
- [ ] **Step 3:** After deploy, run the migration on production (`pnpm migrate:redirects` with prod `DATABASE_URL`) and verify `curl -sI https://siamaksalman.me/zh` returns 308 to `/zh-CN`.
