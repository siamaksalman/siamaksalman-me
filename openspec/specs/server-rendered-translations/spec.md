# server-rendered-translations Specification

## Purpose
TBD - created by archiving change seo-geo-optimization. Update Purpose after archive.
## Requirements
### Requirement: Translation content is server-rendered
`TranslatedPostContent` SHALL be a server component receiving `post` and `translation` (nullable) as props. It SHALL NOT use `"use client"`, `useState`, or `useEffect`. All translation fetching SHALL happen in the parent page server component before rendering.

#### Scenario: Crawler sees translated content
- **WHEN** a search engine crawler requests `/es-ES/posts/my-post`
- **THEN** the HTML response contains the Spanish post title and body
- **THEN** no JavaScript execution is required to see the translated content

#### Scenario: Missing translation falls back to English
- **WHEN** `/fr-FR/posts/my-post` is requested but no French translation exists
- **THEN** the page server-renders the original English content
- **THEN** a "Translation not available" notice is visible in the rendered HTML

### Requirement: English post page passes null translation
The English post page (`app/posts/[slug]/page.tsx`) SHALL pass `translation={null}` to `TranslatedPostContent`, which then renders `post.title` and `post.content` directly.

#### Scenario: English page renders without translation fetch
- **WHEN** a user visits `/posts/my-post` (English)
- **THEN** no translation API call is made
- **THEN** English content renders directly from the post row

