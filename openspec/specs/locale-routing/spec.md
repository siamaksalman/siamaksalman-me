# locale-routing Specification

## Purpose
TBD - created by archiving change seo-geo-optimization. Update Purpose after archive.
## Requirements
### Requirement: Translations served at locale path URLs
The system SHALL serve translated post content at `/[locale]/posts/[slug]` (e.g., `/es-ES/posts/my-post`). English canonical SHALL remain at `/posts/[slug]` with no prefix.

#### Scenario: Locale path renders translated content server-side
- **WHEN** a crawler or user requests `/es-ES/posts/my-post`
- **THEN** the page server-renders the Spanish translation of the post
- **THEN** no client-side fetch is needed to display the translated content

#### Scenario: Unknown locale returns 404
- **WHEN** a request arrives at `/xx-XX/posts/my-post` for an unsupported locale
- **THEN** the page returns a 404 response

### Requirement: Legacy query-param URLs redirect to locale paths
The system SHALL redirect `?lang=<code>` query-param URLs to their equivalent locale path with a `301` permanent redirect.

#### Scenario: Query-param redirect
- **WHEN** a user visits `/posts/my-post?lang=es`
- **THEN** they are permanently redirected to `/es-ES/posts/my-post`

### Requirement: DB locale codes use full IETF format
`post_translations.locale_code` SHALL store IETF locale strings (`es-ES`, `zh-CN`, `pt-BR`, `ar-SA`, `de-DE`, `fr-FR`, `it-IT`, `ja-JP`, `ko-KR`). Short codes (`es`, `zh`, etc.) SHALL NOT be valid.

#### Scenario: Locale code stored correctly
- **WHEN** a translation is created for Spanish
- **THEN** `locale_code` is stored as `es-ES`, not `es`

### Requirement: Language selector uses locale path URLs
The `LanguageSelector` component SHALL generate links using locale path format (`/[locale]/posts/[slug]`) rather than query parameters.

#### Scenario: Language selector links are correct
- **WHEN** a user views the language selector on `/posts/my-post`
- **THEN** the Spanish option links to `/es-ES/posts/my-post`
- **THEN** the English option links to `/posts/my-post`

