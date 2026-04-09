# sitemap-robots Specification

## Purpose
TBD - created by archiving change seo-geo-optimization. Update Purpose after archive.
## Requirements
### Requirement: Dynamic XML sitemap covers all posts and locale variants
`app/sitemap.ts` SHALL export a default function returning `MetadataRoute.Sitemap`. It SHALL include: one entry per published English post at `/posts/[slug]`, and one entry per `post_translations` row at `/[locale]/posts/[slug]`. `lastModified` SHALL use `updated_at` or `created_at`.

#### Scenario: Sitemap includes English and locale entries
- **WHEN** there are 5 published posts, each with Spanish and French translations
- **THEN** the sitemap contains 15 entries (5 English + 5 Spanish + 5 French)
- **THEN** each entry has an absolute URL and `lastModified` date

#### Scenario: Unpublished posts excluded from sitemap
- **WHEN** a post has `published = false`
- **THEN** neither the English nor any locale variant appears in the sitemap

### Requirement: `robots.txt` blocks admin and API routes; allows AI crawlers
`public/robots.txt` SHALL disallow `/api/` and `/admin/` for all crawlers. AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended) SHALL be allowed (not blocked), enabling citation in AI-generated answers. The sitemap URL SHALL be declared.

#### Scenario: robots.txt blocks admin routes
- **WHEN** a crawler fetches `/robots.txt`
- **THEN** `Disallow: /api/` and `Disallow: /admin/` are present for `User-agent: *`
- **THEN** `Sitemap: <base_url>/sitemap.xml` is present
- **THEN** AI crawler user-agents are NOT listed with Disallow directives

