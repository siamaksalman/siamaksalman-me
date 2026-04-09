## Context

The platform uses Next.js 16 App Router with server components, Neon PostgreSQL, and Google Gemini AI. It currently supports 10 language translations stored in `post_translations` with a `language_code` short code (e.g., `zh`). Translations are fetched client-side in `TranslatedPostContent` via `useEffect`, making them invisible to crawlers. URLs use `?lang=es` query params. There is no sitemap, no robots.txt, and Gemini prompts have no SEO awareness.

The SEO/AEO best practices skill provides guidelines across four domains: EEAT (Experience, Expertise, Authoritativeness, Trustworthiness), technical SEO (metadata, sitemaps, hreflang, robots.txt), structured data (JSON-LD `@graph`), and AEO (answer engine optimization for AI assistants like Perplexity and Google AI Overviews).

## Goals / Non-Goals

**Goals:**
- Translated content is server-rendered and crawlable
- URLs use clean locale paths (`/zh-CN/posts/slug`)
- Gemini is SEO/AEO-aware on every content operation
- Sitemap and robots.txt exist and are correct
- JSON-LD covers Article + BreadcrumbList + FAQPage + WebSite
- hreflang uses full IETF locale codes with `x-default`
- keywords come from Gemini analysis, not title word-splitting

**Non-Goals:**
- OG image generation
- Google Search Console integration
- Analytics / AEO tracking (Perplexity referral monitoring)
- Separate regional content (e.g., `es-MX` vs `es-ES` as distinct translations — one Spanish translation maps to `es-ES`)

## Decisions

### D1: English stays at `/posts/[slug]`; translations at `/[locale]/posts/[slug]`

**Decision**: Don't move English. Add `app/[locale]/posts/[slug]/page.tsx` for translations only.

**Rationale**: Avoids breaking all existing English URLs. English is the canonical root. Translations live under their locale prefix. `x-default` and `en` hreflang both point to `/posts/[slug]`.

**Alternative considered**: `/en/posts/[slug]` for English too — cleaner symmetry but breaks existing URLs and SEO equity.

---

### D2: One locale code per language, not full regional variants

**Decision**: Each language maps to one canonical locale (e.g., Spanish → `es-ES`, Chinese → `zh-CN`, Portuguese → `pt-BR`). No `es-MX` or `zh-TW` variants.

**Rationale**: Single admin platform — generating separate content per region is out of scope. One translation per language is the current model. We use the most-spoken variant as the canonical locale. hreflang will cover the primary locale; secondary regions can be added later.

**Locale mapping**:
```
es → es-ES   pt → pt-BR   zh → zh-CN
fr → fr-FR   ar → ar-SA   de → de-DE
it → it-IT   ja → ja-JP   ko → ko-KR
```

---

### D3: Shared Gemini `systemInstruction` stored in `lib/seo.ts`

**Decision**: Create `lib/seo.ts` exporting `SEO_AEO_SYSTEM_INSTRUCTION` (a string constant) and JSON-LD builder functions. All Gemini route handlers import and apply it via `getGenerativeModel({ model, systemInstruction })`.

**Rationale**: One place to maintain the SEO persona. Updating best practices propagates to all Gemini routes automatically. Follows the spirit of "adding the seo-aeo-best-practices skill to Gemini."

The system instruction embeds:
- EEAT: lead with expertise signals, suggest citations, recommend author credentials
- Technical SEO: titles <60 chars keyword-first, descriptions <160 chars with CTA
- AEO: direct answers first, question-style H2s, FAQ pairs for featured snippet capture
- Structured data: recommend Article + FAQ schema types
- GEO: identify relevant IETF locale codes for content

---

### D4: `TranslatedPostContent` becomes a pure presentational server component

**Decision**: Remove `"use client"`, `useState`, `useEffect`. The component accepts `translatedContent` as a prop. Fetching moves to `PostPage` (server component) for English and `LocalePostPage` for translations.

**Rationale**: Eliminates the crawlability bug entirely. No JavaScript needed for content rendering. Simpler component with no async side effects.

**LanguageSelector** stays as a client component (uses `usePathname` for active state).

---

### D5: `seo-analyze` returns structured JSON; stored fields updated after analysis

**Decision**: `/api/seo-analyze` returns `{ seoTitle, seoDescription, keywords, faqSuggestions, geoRegions }`. The translation manager calls this endpoint and the admin can accept/edit suggestions before saving back to `post_translations`.

**Rationale**: Gemini suggestions shouldn't auto-save — admin reviews them. The translation manager already handles per-language editing; adding an analysis panel is a natural extension.

---

### D6: JSON-LD uses `@graph` pattern combining multiple schema types

**Decision**: Single `<script type="application/ld+json">` with `@graph` array: `Article`, `BreadcrumbList`, `WebSite`, and `FAQPage` (conditional — only when FAQ suggestions exist in the translation record).

**Rationale**: `@graph` is the recommended pattern for pages with multiple schema types. Google's Rich Results can apply multiple enhancements from a single block.

## Risks / Trade-offs

| Risk | Mitigation |
|------|-----------|
| DB migration renames column + updates values — destructive if run wrong | Write migration as a transaction; test on staging first |
| Existing `?lang=` links (bookmarks, external links) break | Add redirects in `next.config.ts`: `?lang=es` → `/es-ES/posts/[slug]` |
| Locale routes conflict with other top-level paths | `[locale]` segment only matches known locale codes via `generateStaticParams` |
| Gemini system instruction increases token count per call | Flash model is cost-efficient; system instruction adds ~300 tokens once per session |
| FAQ schema with user-generated content could expose XSS in JSON-LD | Sanitize FAQ answer strings before serializing to JSON-LD (strip HTML tags) |

## Migration Plan

1. **DB migration** (in a transaction):
   ```sql
   ALTER TABLE post_translations RENAME COLUMN language_code TO locale_code;
   ALTER TABLE post_translations ALTER COLUMN locale_code TYPE VARCHAR(10);
   UPDATE post_translations SET locale_code = CASE locale_code
     WHEN 'es' THEN 'es-ES' WHEN 'fr' THEN 'fr-FR' WHEN 'de' THEN 'de-DE'
     WHEN 'it' THEN 'it-IT' WHEN 'pt' THEN 'pt-BR' WHEN 'ar' THEN 'ar-SA'
     WHEN 'zh' THEN 'zh-CN' WHEN 'ja' THEN 'ja-JP' WHEN 'ko' THEN 'ko-KR'
     ELSE locale_code END;
   ```
2. Add `next.config.ts` redirects for `?lang=` query params → locale paths
3. Deploy new `app/[locale]/posts/[slug]/page.tsx`
4. Update `LanguageSelector` to emit locale paths
5. Update `TranslationManager` locale references
6. Deploy `app/sitemap.ts` and `public/robots.txt`
7. Submit updated sitemap to Google Search Console

**Rollback**: Revert column rename; revert routing changes. Old `?lang=` URLs still work via redirect.

## Open Questions

- Should `faq_suggestions` from Gemini be stored as a new `faq_suggestions JSONB` column on `post_translations`, or kept in memory only? (Recommendation: store them — enables JSON-LD without re-calling Gemini on every page render)
- Should the `LanguageSelector` show locale codes (`zh-CN`) or language names (`Chinese`)? (Recommendation: language names for UX, locale codes in URLs)
