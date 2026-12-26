## 1. Database Migration

- [x] 1.1 Rename `post_translations.language_code` → `locale_code` and change type to `VARCHAR(10)`
- [x] 1.2 Migrate existing short codes: `es→es-ES`, `fr→fr-FR`, `de→de-DE`, `it→it-IT`, `pt→pt-BR`, `ar→ar-SA`, `zh→zh-CN`, `ja→ja-JP`, `ko→ko-KR`
- [x] 1.3 Add `faq_suggestions JSONB` column to `post_translations`
- [ ] 1.4 Run migration in a transaction; verify row counts before and after
- [x] 1.5 Update `lib/types.ts`: rename `PostTranslation.language_code` → `locale_code`; add `faq_suggestions?: Array<{ question: string; answer: string }>`

## 2. SEO Library (`lib/seo.ts`)

- [x] 2.1 Create `lib/seo.ts` with `SEO_AEO_SYSTEM_INSTRUCTION` string constant embedding EEAT, AEO, technical SEO, and structured data best practices
- [x] 2.2 Add `LOCALE_MAP` constant: `{ es: 'es-ES', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', pt: 'pt-BR', ar: 'ar-SA', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR' }`
- [x] 2.3 Add `buildArticleSchema(post, translation?, baseUrl)` JSON-LD builder
- [x] 2.4 Add `buildBreadcrumbSchema(postTitle, postUrl, baseUrl)` JSON-LD builder
- [x] 2.5 Add `buildWebSiteSchema(baseUrl)` JSON-LD builder with `SearchAction`
- [x] 2.6 Add `buildFaqSchema(faqSuggestions)` JSON-LD builder with answer HTML-stripping
- [x] 2.7 Add `buildGraphJsonLd(schemas[])` composer returning `{ "@context", "@graph" }`

## 3. Update Existing Gemini Routes

- [x] 3.1 Update `app/api/translate/route.ts` to apply `SEO_AEO_SYSTEM_INSTRUCTION` as `systemInstruction`
- [x] 3.2 Update `app/api/generate/route.ts` to apply `SEO_AEO_SYSTEM_INSTRUCTION`
- [x] 3.3 Update `app/api/enhance/route.ts` to apply `SEO_AEO_SYSTEM_INSTRUCTION`

## 4. New `/api/seo-analyze` Endpoint

- [x] 4.1 Create `app/api/seo-analyze/route.ts` with `POST` handler
- [x] 4.2 Validate `{ content, title, locale }` in request body; return `400` if missing
- [x] 4.3 Call Gemini with `SEO_AEO_SYSTEM_INSTRUCTION` and a structured prompt requesting JSON output: `{ seoTitle, seoDescription, keywords, faqSuggestions, geoRegions }`
- [x] 4.4 Parse and validate Gemini's JSON response; return `500` if malformed
- [x] 4.5 Return structured response `{ seoTitle, seoDescription, keywords, faqSuggestions, geoRegions }`

## 5. Locale Routing

- [x] 5.1 Add `next.config.mjs` redirects mapping `?lang=<code>` to locale paths (permanent 301)
- [x] 5.2 Create `app/[locale]/posts/[slug]/page.tsx` with `generateStaticParams` covering all locale+slug combinations from `post_translations`
- [x] 5.3 Add `generateMetadata` to locale page: fetch translation SEO fields, emit full hreflang alternates with IETF locale codes and `x-default`
- [x] 5.4 Fetch translation server-side in locale page; pass to `TranslatedPostContent` as prop

## 6. Server-Render Translations

- [x] 6.1 Remove `"use client"`, `useState`, `useEffect`, and client-side fetch from `components/translated-post-content.tsx`
- [x] 6.2 Accept `translation: PostTranslation | null` as a prop; render `translation.title ?? post.title` and `translation.content ?? post.content`
- [x] 6.3 Update `app/posts/[slug]/page.tsx` (English page) to pass `translation={null}` explicitly
- [x] 6.4 Update `app/posts/[slug]/page.tsx` `generateMetadata` to use real `seo_keywords` from DB; emit full hreflang for all existing translations

## 7. JSON-LD Structured Data

- [x] 7.1 Update `app/posts/[slug]/page.tsx`: replace inline `jsonLd` object with `buildGraphJsonLd([buildArticleSchema(...), buildBreadcrumbSchema(...), buildWebSiteSchema(...), ...faqSchema])`
- [x] 7.2 Update `app/[locale]/posts/[slug]/page.tsx` to emit locale-aware `@graph` JSON-LD (Article with `inLanguage`, same Breadcrumb + WebSite + FAQ)
- [x] 7.3 Verify FAQ schema only included when `faq_suggestions` is non-empty

## 8. Sitemap and Robots

- [x] 8.1 Update `app/sitemap.ts` querying all published posts and their `post_translations` rows; return `MetadataRoute.Sitemap` array
- [x] 8.2 Update `app/robots.ts` with `Disallow: /api/`, `Disallow: /admin/`, `Sitemap:` directive, and AI crawlers allowed

## 9. Language Selector Update

- [x] 9.1 Update `components/language-selector.tsx` to generate locale-path URLs (`/es-ES/posts/[slug]`) instead of `?lang=es` query params
- [x] 9.2 Accept `postSlug` prop; use `usePathname()` to determine active locale

## 10. Translation Manager SEO Panel

- [x] 10.1 Add "Analyze SEO" button per locale in `components/translation-manager.tsx`
- [x] 10.2 On click, call `POST /api/seo-analyze` with the locale's content and display results
- [x] 10.3 Show keyword chips, FAQ Q&A pairs, and geo region tags in the panel
- [x] 10.4 Add "Apply Suggestions" button: populate `seoTitle`, `seoDescription`, `seoKeywords`, `faqSuggestions` fields from Gemini response
- [x] 10.5 Ensure `faq_suggestions` is saved when admin saves the translation

## 11. Verification

- [ ] 11.1 Test: `/es-ES/posts/my-post` HTML contains Spanish title (no JS required)
- [ ] 11.2 Test: `/posts/my-post?lang=es` redirects to `/es-ES/posts/my-post`
- [ ] 11.3 Test: `generateMetadata` keywords come from DB `seo_keywords`, not title split
- [ ] 11.4 Test: JSON-LD `@graph` contains Article + BreadcrumbList + WebSite on English page
- [ ] 11.5 Test: JSON-LD includes FAQPage when `faq_suggestions` exist
- [ ] 11.6 Test: `/sitemap.xml` lists all published posts and locale variants
- [ ] 11.7 Test: `/robots.txt` disallows `/api/` and `/admin/`
- [ ] 11.8 Test: `/api/seo-analyze` returns `{ seoTitle, seoDescription, keywords, faqSuggestions, geoRegions }`
- [ ] 11.9 Validate JSON-LD with Google Rich Results Test
