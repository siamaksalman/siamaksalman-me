# structured-data Specification

## Purpose
TBD - created by archiving change seo-geo-optimization. Update Purpose after archive.
## Requirements
### Requirement: JSON-LD uses @graph pattern with multiple schema types
Every post page SHALL emit a single `<script type="application/ld+json">` block using the `@graph` pattern combining: `Article`, `BreadcrumbList`, `WebSite`, and `FAQPage` (when `faq_suggestions` exist). The `@context` SHALL be declared once at the top level.

#### Scenario: Post page emits valid @graph JSON-LD
- **WHEN** a post page is rendered
- **THEN** the HTML contains a `<script type="application/ld+json">` with `@context: "https://schema.org"` and `@graph` array
- **THEN** the graph includes an `Article` node with `headline`, `datePublished`, `dateModified`, `author`, `publisher`
- **THEN** the graph includes a `BreadcrumbList` node: Home → Post title
- **THEN** the graph includes a `WebSite` node with `SearchAction`

#### Scenario: FAQPage schema included when suggestions exist
- **WHEN** a post has `faq_suggestions` stored and non-empty
- **THEN** the `@graph` includes a `FAQPage` node with `mainEntity` array of Question/Answer pairs
- **THEN** FAQ answer strings are HTML-stripped before serialization

#### Scenario: FAQPage schema omitted when no suggestions
- **WHEN** a post has no `faq_suggestions`
- **THEN** the `@graph` does NOT include a `FAQPage` node

### Requirement: JSON-LD is language-aware for locale pages
On locale pages (`/[locale]/posts/[slug]`), the `Article` node SHALL use the translation's `title`, `excerpt`, and locale-appropriate `inLanguage` value.

#### Scenario: Spanish page JSON-LD uses Spanish content
- **WHEN** `/es-ES/posts/my-post` is rendered
- **THEN** `Article.headline` is the Spanish title
- **THEN** `Article.inLanguage` is `"es-ES"`

### Requirement: `generateMetadata` uses real keywords and full hreflang
`generateMetadata` SHALL read `seo_keywords` from the `post_translations` row (or the `posts` row for English) instead of splitting the title. It SHALL emit hreflang `alternates.languages` using full IETF locale codes for all available translations, plus `x-default` pointing to the English canonical URL.

#### Scenario: Keywords come from DB, not title split
- **WHEN** `generateMetadata` runs for a post with stored `seo_keywords`
- **THEN** the `keywords` metadata field uses the stored array, not `title.split(" ")`

#### Scenario: hreflang covers all locale variants
- **WHEN** `generateMetadata` runs for a post with Spanish and Chinese translations
- **THEN** `alternates.languages` includes `es-ES`, `zh-CN`, `x-default`, and `en`
- **THEN** each value is a full absolute URL to the locale path

