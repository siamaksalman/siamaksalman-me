# Redirect management + locale homepages — design

## Why
Google Search Console reports 404s, e.g. `https://siamaksalman.me/zh`. Causes found:
- Locale URLs use full codes (`/zh-CN`, `/es-ES`, ...; see `SUPPORTED_LANGUAGES` in `lib/types.ts`), so short codes 404.
- `app/[locale]/` has only `posts/`, so no locale root page exists.
- Redirects are only static entries in `next.config.mjs`; nothing is editable at runtime.

## Goals
1. DB-backed redirects, managed from the admin panel, applied at request time.
2. Built-in short-code aliases: `/zh` -> `/zh-CN` (also `/zh/...` -> `/zh-CN/...`) for all 9 non-English locales.
3. Locale homepages at `/[locale]` listing posts translated into that locale, English fallback for untranslated ones, translated chrome, correct `lang`/`dir`, hreflang between `/` and locale pages.

## Non-goals
- 404 logging / "create redirect from 404" (explicitly deferred by the user).
- Regex or wildcard redirects (exact path match only, v1).
- Translating post bodies (already handled by `post_translations`).

## Decisions (user-approved scope; implementation details are builder's call)
- Table `redirects`: id, source_path (unique, normalized: leading slash, no trailing slash, lowercase compare), destination (path or absolute URL), permanent bool (308 vs 307), enabled bool, timestamps. Migration as idempotent SQL in `scripts/` plus `pnpm migrate:*` script, matching existing convention.
- Matching in `proxy.ts` (runs on every page request). Aliases are code, checked first; then DB lookup. Guard against loops (source == destination, and chains are not followed).
- Admin: new "Redirects" tab in `app/admin/page.tsx` (add/edit/delete/toggle), API routes under `app/api/redirects` guarded by `requireContentAccess`.
- Locale homepage reuses current homepage layout; unknown locales and `en` still 404 on `/en`.

## Constraints
- Next.js 16, Neon raw SQL (`lib/db.ts`), shadcn/ui, vitest.
- CLAUDE.md: run GitNexus impact analysis before editing any existing symbol; detect_changes before commit.
- Proxy DB lookups must be cheap (single indexed query) and fail open (on DB error, pass the request through).

## Left to builder
Exact component structure, translated UI strings for the 9 locales, cache strategy for redirect lookups.
