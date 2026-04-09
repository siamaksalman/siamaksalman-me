# gemini-seo-intelligence Specification

## Purpose
TBD - created by archiving change seo-geo-optimization. Update Purpose after archive.
## Requirements
### Requirement: All Gemini routes use the SEO/AEO system instruction
Every Gemini model instantiation in `/api/translate`, `/api/generate`, `/api/enhance`, and `/api/seo-analyze` SHALL apply `SEO_AEO_SYSTEM_INSTRUCTION` from `lib/seo.ts` as the model's `systemInstruction`. The instruction SHALL encode EEAT principles, AEO direct-answer structure, technical SEO constraints (title <60 chars, description <160 chars), and structured data recommendations.

#### Scenario: Translation respects SEO constraints
- **WHEN** `/api/translate` translates an SEO title to Spanish
- **THEN** the returned title is under 60 characters
- **THEN** the primary keyword appears near the beginning

#### Scenario: Generated content follows AEO structure
- **WHEN** `/api/generate` creates a new blog post
- **THEN** the content leads with a direct answer or definition
- **THEN** headings are framed as questions where appropriate

### Requirement: `/api/seo-analyze` returns structured SEO intelligence
`POST /api/seo-analyze` SHALL accept `{ content, title, locale }` and return a JSON object with `seoTitle` (string, <60 chars), `seoDescription` (string, <160 chars), `keywords` (string[], 5-10 items), `faqSuggestions` (array of `{ question, answer }`), and `geoRegions` (string[], IETF locale codes relevant to this content).

#### Scenario: Analysis returns complete SEO data
- **WHEN** `POST /api/seo-analyze` is called with post content and locale `es-ES`
- **THEN** response includes `seoTitle` under 60 chars
- **THEN** response includes `seoDescription` under 160 chars
- **THEN** response includes at least 5 `keywords` relevant to the content
- **THEN** response includes at least 2 `faqSuggestions` as question/answer pairs
- **THEN** response includes `geoRegions` array of IETF locale codes

#### Scenario: Analysis rejected without required fields
- **WHEN** `POST /api/seo-analyze` is called without `content` or `title`
- **THEN** response is `400` with `{ error: "content and title are required" }`

### Requirement: FAQ suggestions stored on translation record
`post_translations` SHALL have a `faq_suggestions JSONB` column storing the array of `{ question, answer }` objects returned by `/api/seo-analyze`. This enables JSON-LD FAQPage generation without re-calling Gemini on every page render.

#### Scenario: FAQ suggestions persisted
- **WHEN** admin accepts Gemini SEO analysis in the translation manager
- **THEN** `faq_suggestions` is saved to the `post_translations` row
- **THEN** subsequent page renders use the stored suggestions for JSON-LD

### Requirement: Translation manager displays SEO analysis panel
The `TranslationManager` component SHALL include an "SEO Analysis" section per language that calls `/api/seo-analyze` and displays keyword suggestions, FAQ suggestions, and geo regions. Admin SHALL be able to accept or dismiss suggestions before saving.

#### Scenario: Admin reviews and accepts SEO suggestions
- **WHEN** admin clicks "Analyze SEO" in the translation manager for a locale
- **THEN** the panel shows Gemini's suggested keywords, FAQ pairs, and geo regions
- **THEN** admin can click "Apply" to populate the SEO fields with suggestions

