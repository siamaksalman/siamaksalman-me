# Pagination, Full-Text Search, and Project Pages — Design

Date: 2026-10-31
Status: Draft, awaiting owner approval

## Intent

The site is Siamak Salman's personal site: a Fractional CTO landing page with a blog. Three gaps:

1. **All published posts load in one list on the home page.** As the archive grows, that page gets long and slow.
2. **Visitors can't find a post they half-remember.** The owner expects people to look for *a phrase* they recall, not browse by topic.
3. **There's nowhere to show the owner's projects** (e.g. GitAccord at http://gitaccord.siamaksalman.me/, Keshtyaar at https://keshtyaar.com/en). Each project needs its own page with a description, a link, and proper SEO, so the pages can rank and be shared.

The owner wants to manage projects the same way as posts: from the **admin panel** and from **MCP clients**.

## Goals

- Paginate the home page post list.
- Add full-text search over post title, excerpt, and body, with the best matches first.
- Add projects: a database table, an admin CRUD UI, MCP tools, a `/projects` index page, and a `/projects/[slug]` page for each project with full SEO.

## Non-goals

- **Tags/categories.** Posts have none today, and the owner said phrase search is what visitors need. (Owner's call.)
- **Translations of projects.** English only for now. (My call, stated to the owner and not objected to.)
- **Searching translated post text.** Search covers English columns only. (My call, stated.)
- An external search service (Algolia, etc.). Postgres is enough at this scale.

## Anti-goals (failure even if it "works")

- Breaking existing SEO: post URLs, the canonical home URL, sitemap entries, `?lang=` translated listing behavior.
- Pagination or search that only works with JavaScript. It must be server-rendered and crawlable, with page/query state in the URL.
- Project pages that are thin or duplicate. Each needs a unique title/description, canonical URL, OG/Twitter images, and JSON-LD.
- Unauthenticated writes. Every project mutation (API and MCP) goes through the existing `requireContentAccess` / MCP auth.

## Constraints and existing patterns

- Next.js App Router, Neon Postgres via the `sql` tagged template in `lib/db.ts`, Tailwind + shadcn/ui, vitest.
- Migrations are a `scripts/migrate-*.sql` file plus a `scripts/migrate-*.js` runner, wired as an `npm run migrate:*` script (see `migrate-post-seo`).
- Admin is a single client page (`app/admin/page.tsx`) that calls `/api/posts` routes guarded by `requireContentAccess`.
- MCP tools live in `lib/mcp/tools.ts`: zod shapes, exported handler functions (unit-tested in `tools.test.ts`), registered via `registerTools` and wrapped in `safe()`.
- SEO helpers are in `lib/seo.ts` (`buildGraphJsonLd`, `buildBreadcrumbSchema`, `serializeJsonLd`, etc.) and `lib/site.ts`. OG images use `lib/og.tsx` (see `app/posts/[slug]/opengraph-image.tsx`).
- The project's CLAUDE.md requires GitNexus `impact` analysis before editing existing symbols, and `detect_changes` before committing.

## Design

### 1. Pagination

- Page size: **10** posts. (My call)
- State lives in the URL: `/?page=2`. Invalid, missing, or out-of-range values fall back to page 1 (or the last page when it's past the end). (My call)
- The home page query switches from "all published posts" to `LIMIT/OFFSET` plus a `COUNT(*)` for the total.
- Controls under the list: **← Newer / Older →** links plus "Page X of Y", styled to match the existing mono/uppercase link style. They are plain `<Link>`s, so they work without JS and are crawlable.
- Links target the `#posts` anchor so readers land on the list, not the top of the hero.
- Must preserve `lang` (and `q`, see below) query params when building page links.
- SEO: page 1 keeps canonical `/`. Pages ≥2 get a canonical of `/?page=N`. (My call: self-referential canonicals, per current Google guidance, so deeper posts stay discoverable.)
- The home page `Blog` JSON-LD lists only the posts on the current page. (My call)
- `TranslatedPostList` keeps working unchanged. It receives the current page's posts and fetches translations only for those, which also cuts its N fetches down to at most 10.

### 2. Full-text search

- **UI:** a search input above "Latest Articles" on the home page. It's a plain `<form method="get" action="/#posts">` with `name="q"`, so it works without JS, and it preserves `lang` via a hidden input. When a query is active, the heading becomes `Results for "…"` with a "Clear" link, and a "No posts match" empty state shows when nothing matches.
- **Engine:** Postgres full-text search.
  - Migration adds a generated column to `posts`:
    `search_vector tsvector GENERATED ALWAYS AS (setweight(to_tsvector('english', coalesce(title,'')), 'A') || setweight(to_tsvector('english', coalesce(excerpt,'')), 'B') || setweight(to_tsvector('english', coalesce(content,'')), 'C')) STORED`
    plus a `GIN` index on it.
  - Query with `websearch_to_tsquery('english', q)`, which handles quoted phrases, `or`, and `-exclude` safely without user-input syntax errors. Order by `ts_rank(search_vector, query) DESC, created_at DESC`.
  - Fallback (my call): when the tsquery is empty (e.g. only stop words) or returns nothing, also try `title ILIKE '%q%' OR excerpt ILIKE '%q%'`, so short or odd phrases still hit. Escape `%`/`_` in the pattern.
- Results are paginated the same way (`/?q=hiring&page=2`). The total count reflects the filtered set.
- Trim `q` and cap it at 200 characters. An empty `q` means no search.
- SEO: search result pages get `robots: { index: false, follow: true }` and canonical `/`. (My call: avoid indexing infinite query-variant pages.)
- Put the query logic in a small, unit-tested module (e.g. `lib/post-search.ts` exporting `getPublishedPostsPage({ page, q, pageSize })` → `{ posts, total, page, totalPages }`) instead of inline in `app/page.tsx`.

### 3. Projects

#### Data (new table `projects`)

| column | type | notes |
|---|---|---|
| id | uuid PK default `gen_random_uuid()` | matches posts |
| name | text not null | |
| slug | text unique not null | generated from name via `slugifyPostTitle` / unique-slug logic (my call: generalize the helper rather than copy it) |
| tagline | text not null default '' | one line, shown on cards |
| description | text not null | Markdown, rendered on the detail page |
| url | text not null | external link; must be `http(s)://` (validated) |
| image_url | text null | optional screenshot/logo, shown on the detail page only; must be `http(s)://`. The share (OG/Twitter) image is always the generated text card (my call: avoids fetching arbitrary external images at render time) |
| repo_url | text null | optional source link (my call: cheap and useful for a CTO portfolio) |
| sort_order | integer not null default 0 | lower first; ties broken by created_at desc |
| published | boolean not null default false | |
| seo_title, seo_description | text null | same semantics as posts |
| seo_keywords | text[] null | |
| created_at, updated_at | timestamptz default now() | |

The migration is `scripts/migrate-projects.sql` + `.js`, `npm run migrate:projects`. Keep it in the same file as the search-vector migration or a sibling file; the builder decides. Add a `Project` type to `lib/types.ts`.

#### Public pages

- **`/projects`**: lists published projects ordered by `sort_order`. Each card shows the name, tagline, and a "Visit →" external link (`target=_blank rel="noopener noreferrer"`). The card title links to the detail page. Matches the site's existing editorial style (serif headings, mono labels, bordered grid like the Services section). Metadata: its own title/description/canonical/OG. JSON-LD: `CollectionPage` + `ItemList` of the projects.
- **`/projects/[slug]`**: name, tagline, image if present, Markdown description (render it the same way post content is rendered), prominent "Visit project →" button, optional "Source" link, back link to `/projects`. 404 for unknown or unpublished slugs.
  - `generateMetadata`: title from `seo_title || name`, description from `seo_description || tagline`, keywords, canonical `/projects/[slug]`, openGraph (type `website`), twitter `summary_large_image`.
  - `opengraph-image.tsx` / `twitter-image.tsx` using `lib/og.tsx` (name + tagline).
  - JSON-LD graph: `SoftwareApplication` (or `CreativeWork` when unsure; my call: `SoftwareApplication` with `url`, `name`, `description`, `author` → the Person `@id`), plus `BreadcrumbList` (Home → Projects → Name). Add a `buildProjectSchema` helper to `lib/seo.ts` with a unit test.
- **Navigation:** add a "Projects" link in the home page hero (next to "Read.") and the footer nav.
- **Sitemap:** add `/projects` and each published project URL (`lastModified` = `updated_at`).
- Both pages are dynamic or revalidated so admin edits show up immediately (follow the current `force-dynamic` approach).

#### Admin panel

- Add a **Posts | Projects** tab switch on `app/admin/page.tsx` (shadcn `Tabs`, already in `components/ui`).
- The Projects tab has a list (name, published badge, sort order, edit/delete) and a "New Project" button that opens a `ProjectEditor` form with every field above. The description is a textarea (Markdown). Reordering is done by editing `sort_order` (my call: no drag-and-drop).
- API routes mirror posts, all guarded by `requireContentAccess`:
  - `GET/POST /api/projects`
  - `GET/PATCH/DELETE /api/projects/[id]`
  - Validate with zod, shared with MCP where practical.

#### MCP tools (in `lib/mcp/tools.ts` or a sibling `lib/mcp/project-tools.ts` registered from `registerTools`)

- `list_projects` (optional `published` filter)
- `get_project` (by id)
- `create_project` (name, description, url required; the rest optional; draft by default; SEO fields encouraged in the tool description, as with `create_post`)
- `update_project` (partial update, including slug, which must stay unique; `published: false` unpublishes)
- **No delete tool.** (Owner's call: MCP clients may only create, edit, and unpublish projects, matching posts, where MCP has no delete either.) Deletion is admin-panel only, via `DELETE /api/projects/[id]`.

Each has a handler unit test like the existing ones.

#### Initial content

The builder visits gitaccord.siamaksalman.me and keshtyaar.com/en and drafts a tagline, description, and SEO fields for each, for the owner to review and publish. (Owner was told this; it's my call.) This is content, not code: don't hard-code it and don't write a seed script. Deliver the drafts in the final hand-off message. If the builder has a working MCP or admin connection to the deployed site, it also creates them there as unpublished drafts; otherwise the owner pastes them into the admin panel. (My call)

## Testing

- Unit: search/pagination module (page clamping, offset math, `q` trimming/capping, ILIKE escaping); `buildProjectSchema`; project MCP handlers; project API route auth (mirror `app/api/admin/api-keys/route.test.ts`).
- Manual: `npm run build` passes; home page pages 1/2/last; search with a phrase, quoted phrase, stop-word-only query, and no-match query; `?lang=es` still shows translated titles while paginating; `/projects` and a detail page render with correct `<head>` meta and JSON-LD; sitemap includes projects; admin CRUD round-trip; MCP create→publish round-trip.

## Left to the builder

- Exact component split and file names beyond those named above.
- Visual details within the existing design language.
- Whether the migrations are one script or two.
