# Pagination, Search, and Projects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Paginate and full-text-search the home page post list, and add admin- and MCP-managed projects with SEO-optimized public pages.

**Architecture:** Two pure data modules carry the logic: `lib/post-search.ts` (paged and searched published posts, using a Postgres `tsvector` column) and `lib/projects.ts` (projects CRUD plus zod schemas). Pages, REST routes and MCP tools are thin layers over those modules. Pagination and search state live in URL query params, so everything is server-rendered and works without JS.

**Tech Stack:** Next.js App Router, Neon Postgres (`sql` tagged template from `lib/db.ts`), zod, vitest, Tailwind + shadcn/ui, react-markdown + remark-gfm.

**Spec:** `docs/superpowers/specs/2026-10-31-pagination-search-projects-design.md`

## Global Constraints

- CLAUDE.md: run GitNexus impact on every existing symbol before editing it: `node .gitnexus/run.cjs impact "<symbol>" --direction upstream --repo .`. Report HIGH/CRITICAL risk, and treat UNKNOWN as unresolved; confirm it with grep. Before each commit, run `node .gitnexus/run.cjs detect-changes --scope all --repo .`.
- Page size: **10**. Search `q` is trimmed and capped at **200** chars. An empty `q` means no search.
- Every project write (REST) goes through `requireContentAccess`. MCP project tools are list/get/create/update only, with **no delete tool**.
- Project `url`, `image_url` and `repo_url` must match `^https?://`.
- Projects are English only. Search covers English `posts` columns only.
- Search result pages: `robots: { index: false, follow: true }`, canonical `/`. Page N≥2 without `q`: canonical `/?page=N`. Page 1: canonical `/`.
- Project share images are always the generated `renderOgCard` card, never `image_url`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. `?page=999`, `?page=-1` or `?page=abc` → clamp to a valid page, never an empty list or a 500. (Task 2 tests)
2. A search `q` with tsquery syntax characters (`a & b`, `foo:*`, `'`, `(`, `!`) → no SQL or tsquery error. `websearch_to_tsquery` plus a parameterized ILIKE with `%`/`_`/`\` escaped. (Task 2 tests)
3. Moving between `?page=1` and `?page=2` with `?lang=es` → the list shows the new page's posts with translated titles. `TranslatedPostList` currently freezes `initialPosts` in `useState`, so it would show stale posts. (Task 3)
4. A project `url` of `javascript:alert(1)` sent via REST or MCP → rejected with 400 / isError. (Task 4 tests)
5. An unpublished project's slug at `/projects/<slug>` → 404. Its OG image renders the generic site card. (Task 7)

---

### Task 1: Database migration and `Project` type

**Files:**
- Create: `scripts/migrate-projects-search.sql`, `scripts/migrate-projects-search.js`
- Modify: `package.json` (add `"migrate:projects-search": "node --experimental-vm-modules scripts/migrate-projects-search.js"`), `lib/types.ts`

**Interfaces:**
- Produces: `posts.search_vector` (tsvector, GIN index `posts_search_vector_idx`), table `projects`, and `export interface Project` in `lib/types.ts`.

- [ ] **Step 1:** Write the SQL, all idempotent:
  - `ALTER TABLE posts ADD COLUMN IF NOT EXISTS search_vector tsvector GENERATED ALWAYS AS (setweight(to_tsvector('english', coalesce(title,'')), 'A') || setweight(to_tsvector('english', coalesce(excerpt,'')), 'B') || setweight(to_tsvector('english', coalesce(content,'')), 'C')) STORED;`
  - `CREATE INDEX IF NOT EXISTS posts_search_vector_idx ON posts USING GIN (search_vector);`
  - `CREATE TABLE IF NOT EXISTS projects` with these columns: `id uuid PK default gen_random_uuid()`, `name text not null`, `slug text unique not null`, `tagline text not null default ''`, `description text not null`, `url text not null`, `image_url text`, `repo_url text`, `sort_order integer not null default 0`, `published boolean not null default false`, `seo_title text`, `seo_description text`, `seo_keywords text[]`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`.
  - `CREATE INDEX IF NOT EXISTS projects_published_order_idx ON projects (published, sort_order, created_at DESC);`
- [ ] **Step 2:** Write the `.js` runner. Mirror `scripts/migrate-post-seo.js`: read the `.sql` file with `fs`, split it on `;` and run each non-empty statement with `sql.query`.
- [ ] **Step 3:** Add `Project` to `lib/types.ts` with the column names above. `image_url`, `repo_url`, `seo_title`, `seo_description` and `seo_keywords` are `| null`; dates are `string`.
- [ ] **Step 4:** Run `npm run migrate:projects-search` against the dev `DATABASE_URL` (pull it with `vercel env pull` if it's missing). Run it twice; the second run must also succeed. If there's no DB access, record that, skip this step and continue.
- [ ] **Step 5:** Run `npx tsc --noEmit`. Expect no new errors. Commit with `feat(db): add post search vector and projects table`.

### Task 2: `lib/post-search.ts`, paged and searched published posts

**Files:**
- Create: `lib/post-search.ts`, `lib/post-search.test.ts`

**Interfaces:**
- Produces:
  - `export const POSTS_PAGE_SIZE = 10`
  - `export function parseListParams(sp: { page?: string | string[]; q?: string | string[] }): { page: number; q: string }`. `page` is an integer ≥1 (bad values → 1). `q` is trimmed and sliced to 200 chars; arrays take the first value.
  - `export function escapeLike(s: string): string` escapes `\`, `%`, `_`.
  - `export type PostListItem = Pick<Post, "id"|"title"|"slug"|"excerpt"|"content"|"created_at"|"updated_at"|"published">`
  - `export async function getPublishedPostsPage(opts: { page: number; q: string; pageSize?: number }): Promise<{ posts: PostListItem[]; total: number; page: number; totalPages: number }>`. `totalPages = max(1, ceil(total/pageSize))`, and `page` is clamped to `[1, totalPages]` **before** the offset is computed (count first, then select).

- [ ] **Step 1: Write the failing tests.** Mock `@/lib/db` the way `lib/mcp/tools.test.ts` does. Tests:
  - `parseListParams({})` → `{ page: 1, q: "" }`; `{ page: "3" }` → 3; `"0"`, `"-2"`, `"abc"`, `"2.5"` → 1; `q: "  hi  "` → `"hi"`; `q` of 300 chars → length 200; `page: ["2","5"]` → 2.
  - `escapeLike("50%_off\\")` → `"50\\%\\_off\\\\"`.
  - With no `q`: the first sql call (count) returns `[{ total: 25 }]` and the second returns 10 rows. `getPublishedPostsPage({ page: 3, q: "" })` → `{ page: 3, totalPages: 3, total: 25 }`, and the select's values include limit `10` and offset `20`.
  - Clamping: total 25, `page: 99` → page 3, offset 20. Total 0 → `{ posts: [], total: 0, page: 1, totalPages: 1 }` with offset 0.
  - With `q: "a & b:*"`: the SQL text of both calls contains `websearch_to_tsquery('english',` and the raw `q` appears only as a bound value, never in the template strings. The ILIKE value is `%a & b:*%` after escaping.
- [ ] **Step 2:** Run `npx vitest run lib/post-search.test.ts`. Expect FAIL (module not found).
- [ ] **Step 3: Implement.** With no `q`: `SELECT COUNT(*)::int AS total FROM posts WHERE published = true`, then select the columns `ORDER BY created_at DESC LIMIT … OFFSET …`. With `q`, use one WHERE for both count and select:
  ```sql
  WHERE published = true AND (
    search_vector @@ websearch_to_tsquery('english', ${q})
    OR title ILIKE ${like} ESCAPE '\' OR excerpt ILIKE ${like} ESCAPE '\'
  )
  ORDER BY ts_rank(search_vector, websearch_to_tsquery('english', ${q})) DESC, created_at DESC
  ```
  where `like = "%" + escapeLike(q) + "%"`. This folds the spec's ILIKE fallback into the same query, so the count and pagination stay consistent; ILIKE-only rows rank 0 and sort by date.
- [ ] **Step 4:** Run `npx vitest run lib/post-search.test.ts`. Expect PASS.
- [ ] **Step 5:** Run detect-changes, then commit with `feat(posts): paged full-text post search`.

### Task 3: Home page pagination and search UI

**Files:**
- Create: `components/post-search-form.tsx`, `components/post-pagination.tsx`, `lib/list-url.ts`, `lib/list-url.test.ts`
- Modify: `app/page.tsx`, `components/translated-post-list.tsx`

**Interfaces:**
- Consumes: `parseListParams`, `getPublishedPostsPage`, `PostListItem` (Task 2).
- Produces:
  - `export function buildListHref(params: { page?: number; q?: string; lang?: string }): string` in `lib/list-url.ts`. Omits `page` when it's 1, omits empty `q`, omits `lang` when it's `"en"` or empty, and always ends with `#posts`. Examples: `{}` → `"/#posts"`; `{ page: 2, q: "ai", lang: "es" }` → `"/?page=2&q=ai&lang=es#posts"` (params in that order, encoded with `URLSearchParams`).
  - `<PostSearchForm q={string} lang={string} />` is a server component. It renders `<form method="get" action="/#posts" role="search">` with `<input type="search" name="q" defaultValue={q} maxLength={200} aria-label="Search articles">`, a hidden `lang` input when `lang && lang !== "en"`, and a submit button. Style it like the newsletter input (mono, bottom border).
  - `<PostPagination page totalPages q lang />` renders nothing when `totalPages <= 1`. Otherwise it shows "← Newer" (when page > 1), "Page X of Y" and "Older →" (when page < totalPages) as `next/link`s built with `buildListHref`, and adds `rel="prev"`/`rel="next"`. Use the existing "Continue reading →" link style.

- [ ] **Step 1:** Run impact on `HomePage` and `TranslatedPostList`, and report the results.
- [ ] **Step 2:** Write failing `lib/list-url.test.ts` tests for the `buildListHref` examples above, plus `{ q: "a&b c" }` → `"/?q=a%26b+c#posts"`. Run them and expect FAIL.
- [ ] **Step 3:** Implement `lib/list-url.ts`. Run the tests and expect PASS.
- [ ] **Step 4:** Fix `TranslatedPostList`. Remove `useState(initialPosts)` and use the `initialPosts` prop directly (Review Focus 3). Also change its local `Post.id` type from `number` to `string`, since post ids are UUIDs.
- [ ] **Step 5:** Update `app/page.tsx`:
  - The page takes `searchParams: Promise<{ page?: string; q?: string; lang?: string }>` and calls `parseListParams` and then `getPublishedPostsPage` in place of the all-posts query.
  - Replace `export const metadata` with `export async function generateMetadata({ searchParams })`. It returns the same object, except: when `q` is set, `alternates.canonical: "/"` and `robots: { index: false, follow: true }`; when `page > 1` (no `q`), `alternates.canonical: "/?page=N"`, the title becomes `${HOME_TITLE} — Page N`, and `openGraph.url` matches the canonical. Keep `alternates.types`.
  - Render `<PostSearchForm>` between the "Latest Articles" heading and the list. When `q` is set, the heading becomes `Results for “{q}”` with a "Clear" link to `buildListHref({ lang })`. Pass the current page's posts to `TranslatedPostList`, and give it `key={`${page}-${q}`}`. Render `<PostPagination>` after the list.
  - Empty state: when `q` is set and `total === 0`, show `No posts match “{q}”` in place of the list (the existing "No posts yet" stays for the no-`q` case).
  - The `Blog` JSON-LD `blogPost` maps only the current page's posts.
  - Add a "Projects." link to `/projects` in the hero (same style as "Read.") and `{ href: "/projects", label: "Projects" }` in the footer nav. That footer link is internal, so use `<Link>` without `target`/`rel`.
- [ ] **Step 6:** Run `npx tsc --noEmit && npx vitest run && npm run lint`. Expect all to pass.
- [ ] **Step 7:** Manual check with `npm run dev` (needs a DB): `/`, `/?page=2`, `/?page=999` (clamped to the last page), `/?q=<word from a post>`, `/?q=a%20%26%20b` (no error), `/?q=zzzzqqq` (empty state), and `/?lang=es&page=2` (translated titles, then Older/Newer keeps `lang`). Check `<link rel=canonical>` and `robots` in view-source.
- [ ] **Step 8:** Run detect-changes, then commit with `feat(home): paginate and search posts`.

### Task 4: `lib/projects.ts`, projects data layer and schemas

**Files:**
- Create: `lib/projects.ts`, `lib/projects.test.ts`
- Modify: `lib/posts.ts` (generalize `createUniqueSlug`)

**Interfaces:**
- Consumes: `Project` (Task 1), `slugifyPostTitle`.
- Produces:
  - In `lib/posts.ts`: `createUniqueSlug(title: string, preferredSlug?: string, exists: (slug: string) => Promise<boolean> = doesSlugExist)`. Existing callers are unchanged.
  - In `lib/projects.ts`:
    - `httpUrl = z.string().trim().regex(/^https?:\/\//i, "must start with http:// or https://").url()`
    - `projectFields` is a zod raw shape: `name` (trimmed, min 1, max 120), `tagline` (trimmed, max 200, optional), `description` (min 1, Markdown), `url: httpUrl`, `image_url: httpUrl.nullable().optional()`, `repo_url: httpUrl.nullable().optional()`, `sort_order` (int, optional), `published` (boolean, optional), `slug` (trimmed, min 1, optional), `seo_title` (max 60, nullable, optional), `seo_description` (max 160, nullable, optional), `seo_keywords` (array of strings, max 10, nullable, optional).
    - `createProjectSchema = z.object(projectFields)`, `updateProjectSchema = z.object(projectFields).partial()`
    - `type CreateProjectInput`, `type UpdateProjectInput` (inferred)
    - `listProjects(opts?: { published?: boolean }): Promise<Project[]>` ordered by `sort_order ASC, created_at DESC`
    - `getProjectById(id: string): Promise<Project | null>`
    - `getPublishedProjectBySlug(slug: string): Promise<Project | null>`
    - `createProject(input: CreateProjectInput): Promise<Project>`, slugged with `createUniqueSlug(name, slug, projectSlugExists)`
    - `updateProject(id: string, patch: UpdateProjectInput): Promise<Project | null | "slug_taken">`. It reads the row, merges `{ ...row, ...definedKeysOf(patch) }` (an explicit `null` clears a nullable field, `undefined` keeps it), normalizes a changed `slug` with `slugifyPostTitle(slug, "")` and checks it's unique among other projects, then writes all columns with `updated_at = NOW()`. Returns null when the id isn't found.
    - `deleteProject(id: string): Promise<boolean>`

- [ ] **Step 1:** Run impact on `createUniqueSlug`.
- [ ] **Step 2: Write failing tests** (mock `@/lib/db`):
  - `createProjectSchema` accepts `{ name: "GitAccord", description: "d", url: "https://gitaccord.siamaksalman.me/" }` and rejects a `url` of `javascript:alert(1)`, `ftp://x` and `"gitaccord.siamaksalman.me"`. It rejects an `image_url` of `data:...`, rejects a blank `name`, and rejects a 61-char `seo_title`.
  - `createProject` inserts slug `gitaccord` for the name "GitAccord" when the slug lookup returns `[]`, and `gitaccord-2` when the first lookup returns `[{}]`.
  - `updateProject` with `{ published: false }` keeps the other fields (the UPDATE values include the original name/url). With `{ image_url: null }`, the written image_url is null. When another project holds the slug → `"slug_taken"`. When the row is missing → null.
- [ ] **Step 3:** Run `npx vitest run lib/projects.test.ts`. Expect FAIL.
- [ ] **Step 4:** Implement the module and the `createUniqueSlug` parameter.
- [ ] **Step 5:** Run `npx vitest run`. Expect all to pass, including the existing post tests.
- [ ] **Step 6:** Run detect-changes, then commit with `feat(projects): data layer and validation`.

### Task 5: REST routes `/api/projects`

**Files:**
- Create: `app/api/projects/route.ts`, `app/api/projects/[id]/route.ts`, `app/api/projects/route.test.ts`

**Interfaces:**
- Consumes: everything in `lib/projects.ts` (Task 4), `requireContentAccess`, `unauthorized`.
- Produces: `GET` (all projects) and `POST` (201 + project) on `/api/projects`; `GET`, `PATCH` (partial, via `updateProjectSchema`) and `DELETE` on `/api/projects/[id]`. Status codes: 400 `{ error, issues }` for a zod failure or invalid JSON; 404 for an unknown id; 409 `{ error: "Slug already in use" }` for `"slug_taken"`; 401 without access; 500 for a thrown error.

- [ ] **Step 1: Write failing tests.** Mirror `app/api/admin/api-keys/route.test.ts`, mocking `@/lib/content-auth` (`requireContentAccess`) and `@/lib/projects`. Test:
  - 401 for every method without access, and no data function is called.
  - POST with a `javascript:` url → 400.
  - A valid POST → 201.
  - PATCH `{ published: false }` → `updateProject` is called with exactly `{ published: false }`.
  - PATCH returning `"slug_taken"` → 409.
  - DELETE of a missing id → 404.
- [ ] **Step 2:** Run `npx vitest run app/api/projects`. Expect FAIL.
- [ ] **Step 3:** Implement the routes.
- [ ] **Step 4:** Run the tests. Expect PASS.
- [ ] **Step 5:** Run detect-changes, then commit with `feat(projects): admin REST API`.

### Task 6: MCP project tools

**Files:**
- Create: `lib/mcp/project-tools.ts`, `lib/mcp/project-tools.test.ts`
- Modify: `lib/mcp/tools.ts` (`registerTools` calls `registerProjectTools(server)`; export `safe`, `ok` and `fail` for reuse)

**Interfaces:**
- Consumes: Task 4's functions and schemas.
- Produces: `registerProjectTools(server: McpServer)`, which registers `list_projects` (`{ published?: boolean }`), `get_project` (`{ id: uuid }`), `create_project` (`createProjectSchema`; `published` defaults to false) and `update_project` (`{ id: uuid }` plus `updateProjectSchema`, requiring at least one field). The handlers are exported as `listProjectsTool`, `getProjectTool`, `createProjectTool` and `updateProjectTool`. **No delete.**
- Tool descriptions:
  - `create_project`: "Create a portfolio project (draft by default). Write a one-line tagline, a Markdown description of what it is, who it's for and what makes it notable, and SEO fields: seo_title (<60 chars), seo_description (<160 chars), 3-10 seo_keywords."
  - `update_project`: "Update fields of a project (only the fields you pass change). Set published=false to unpublish. Projects cannot be deleted via MCP."

- [ ] **Step 1:** Run impact on `registerTools`.
- [ ] **Step 2: Write failing tests:**
  - `registerProjectTools` registers exactly the 4 names, and none of them match `/delete/`.
  - `updateProjectTool({ id })` with no fields → isError.
  - `"slug_taken"` → isError text containing "Slug already in use".
  - Not found → isError.
  - `createProjectTool` returns the JSON of the created project.
- [ ] **Step 3:** Run them and expect FAIL. Implement. Run `npx vitest run lib/mcp` and expect PASS; the existing `tools.test.ts` must stay green.
- [ ] **Step 4:** Run detect-changes, then commit with `feat(mcp): project tools (no delete)`.

### Task 7: Public project pages, SEO and sitemap

**Files:**
- Create: `app/projects/page.tsx`, `app/projects/[slug]/page.tsx`, `app/projects/[slug]/opengraph-image.tsx`, `app/projects/[slug]/twitter-image.tsx`
- Modify: `lib/seo.ts`, `lib/seo.test.ts`, `app/sitemap.ts`

**Interfaces:**
- Consumes: `listProjects`, `getPublishedProjectBySlug`, `renderOgCard`, `OG_SIZE`, `OG_CONTENT_TYPE`, `buildGraphJsonLd`, `serializeJsonLd`, and `getSiteUrl`/`SITE_NAME`/`TWITTER_HANDLE`.
- Produces in `lib/seo.ts`:
  - `buildProjectSchema(project: Pick<Project,"name"|"slug"|"tagline"|"description"|"url"|"image_url"|"repo_url"|"seo_description"|"updated_at">, baseUrl: string)` → `{ "@type": "SoftwareApplication", "@id": `${baseUrl}/projects/${slug}#project`, name, description: seo_description || tagline, url, applicationCategory: "WebApplication", author: { "@id": `${baseUrl}/#person` }, mainEntityOfPage: `${baseUrl}/projects/${slug}`, dateModified: updated_at }`, adding `image` and `codeRepository` only when they're set.
  - `buildBreadcrumbTrail(items: Array<{ name: string; url: string }>)` → a `BreadcrumbList` with positions starting at 1.
  - `buildProjectListSchema(projects, baseUrl)` → `{ "@type": "CollectionPage", url: `${baseUrl}/projects`, name: "Projects", mainEntity: { "@type": "ItemList", itemListElement: [{ "@type": "ListItem", position, url, name }] } }`.

- [ ] **Step 1: Write failing `lib/seo.test.ts` tests** for the three builders:
  - `image` and `codeRepository` are omitted when null.
  - Positions are 1..n.
  - `description` falls back to `tagline`.
- [ ] **Step 2:** Run them and expect FAIL. Implement. Expect PASS.
- [ ] **Step 3:** Write `/projects`. Use `force-dynamic` and `listProjects({ published: true })`.
  - Header and section style match the home page's Services grid (mono eyebrow "Projects", serif h1).
  - Each card: name linking to `/projects/[slug]`, tagline, "Visit →" external link (`target="_blank" rel="noopener noreferrer"`), and a back link to `/`.
  - Empty state "No projects yet".
  - Metadata: title `Projects`, description `Products and open-source projects built by Siamak Salman.`, canonical `/projects`, plus openGraph and twitter (repeat siteName/locale/card like the home page).
  - JSON-LD: graph of `buildProjectListSchema` and a breadcrumb trail of Home → Projects.
- [ ] **Step 4:** Write `/projects/[slug]`. Use `force-dynamic`; call `notFound()` when `getPublishedProjectBySlug` returns null.
  - Content: name (h1), tagline, `image_url` as a plain `<img>` with `alt={name}` when set (no `next/image`, since it's a remote domain not in the config), and the description through `ReactMarkdown` + `remarkGfm` with the same prose classes as `components/translated-post-content.tsx`.
  - Links: a "Visit project →" button (external), a "Source" link when `repo_url` is set, and "← All projects".
  - `generateMetadata`: title `seo_title || name`, description `seo_description || tagline`, keywords, canonical `/projects/${slug}`, openGraph `type: "website"`, twitter `summary_large_image`. If the project isn't found, return `{ title: "Project not found", robots: { index: false } }`.
  - JSON-LD: `buildProjectSchema` plus a breadcrumb trail of Home → Projects → name.
- [ ] **Step 5:** Write the OG and Twitter images. Copy the shape of `app/posts/[slug]/opengraph-image.tsx`: `eyebrow: "Project"`, `title: name`, `description: seo_description || tagline`, and the generic `SITE_TITLE` card when the project is missing or unpublished.
- [ ] **Step 6:** Update the sitemap. Run impact on `sitemap` first. Add `{ url: `${baseUrl}/projects`, changeFrequency: "monthly", priority: 0.7 }` and, for each published project, `/projects/${slug}` with `lastModified: updated_at` and `priority: 0.7`.
- [ ] **Step 7:** Run `npx tsc --noEmit && npx vitest run && npm run lint`, and expect all to pass. Then check manually: `/projects`, a published project, a draft's slug (404), `/projects/x/opengraph-image` (PNG), and `/sitemap.xml` listing the projects.
- [ ] **Step 8:** Run detect-changes, then commit with `feat(projects): public pages with SEO`.

### Task 8: Admin panel Projects tab

**Files:**
- Create: `components/project-editor.tsx`, `components/project-list.tsx`
- Modify: `app/admin/page.tsx`

**Interfaces:**
- Consumes: `/api/projects` routes (Task 5), `Project`, `CreateProjectInput`.
- Produces:
  - `<ProjectEditor initialData?: Project onSave(data: CreateProjectInput): Promise<string | null> onCancel />`. `onSave` returns an error message to show, or null. The form has every field from `projectFields`: inputs, a textarea for the description, a switch for published, a number input for sort_order, and keywords as comma-separated text that is split and trimmed on save. Empty optional URL fields are sent as `null`.
  - `<ProjectList projects onEdit onDelete onTogglePublished />` uses the same Card/Badge look as `PostList`. It shows the name, a Published/Draft badge, "Order N", the url, and edit/delete/publish-toggle buttons.

- [ ] **Step 1:** Run impact on `AdminPage`.
- [ ] **Step 2:** Wrap the dashboard body in shadcn `Tabs` (`components/ui/tabs.tsx`) with "Posts" and "Projects". The existing posts UI moves unchanged into the Posts tab. The header's "New Post" button becomes tab-aware: "New Project" on the Projects tab.
- [ ] **Step 3:** Projects tab state follows the posts pattern: fetch `/api/projects`, create (POST), edit (PATCH), delete (DELETE after `confirm`), and toggle published (PATCH `{ published }`). Show API error messages (400/409) in the editor instead of failing silently.
- [ ] **Step 4:** Run `npx tsc --noEmit && npm run lint`, and expect both to pass. Manual round-trip in `npm run dev` while logged in: create a draft, edit it, publish it (it then appears on `/projects`), unpublish it, then delete it.
- [ ] **Step 5:** Run detect-changes, then commit with `feat(admin): manage projects`.

### Task 9: Final verification and starting content

- [ ] **Step 1:** Run `npx vitest run && npm run lint && npm run build`. Expect all to pass, and paste the summary lines.
- [ ] **Step 2:** Run `node .gitnexus/run.cjs detect-changes --scope compare --base-ref "main" --repo .`. Confirm the result is not partial or truncated, and report the affected processes.
- [ ] **Step 3:** Fetch https://gitaccord.siamaksalman.me/ and https://keshtyaar.com/en. For each, draft a name, tagline (≤200 chars), Markdown description (2–4 short paragraphs: what it is, who it's for, what's notable), url, seo_title (≤60), seo_description (≤160) and 5–8 seo_keywords. Only state facts the sites themselves support.
- [ ] **Step 4:** Deliver the drafts in the hand-off message. If an MCP or admin connection to the deployed site is available, also create them as **unpublished** drafts there. Never seed them via code.
