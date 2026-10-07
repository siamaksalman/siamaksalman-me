import type { Post, PostTranslation } from "@/lib/types"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

// Derived from SUPPORTED_LANGUAGES — single source of truth
export const LOCALE_MAP: Record<string, string> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map(({ code, locale }) => [code, locale]),
)

export const LOCALE_TO_CODE: Record<string, string> = Object.fromEntries(
  SUPPORTED_LANGUAGES.map(({ code, locale }) => [locale, code]),
)

export const SEO_AEO_SYSTEM_INSTRUCTION = `You are an expert SEO and AEO (Answer Engine Optimization) specialist following Google's EEAT framework and technical SEO best practices.

EEAT PRINCIPLES (Experience, Expertise, Authoritativeness, Trustworthiness):
- Signal expertise through precise, accurate, and comprehensive coverage of the topic
- Recommend citing authoritative sources where applicable
- Encourage content that demonstrates first-hand knowledge or analysis
- Ensure trustworthiness through accuracy and transparent authorship signals

TECHNICAL SEO:
- Titles MUST be under 60 characters with the primary keyword near the beginning
- Meta descriptions MUST be under 160 characters and include a clear call-to-action
- Keywords should be specific, topically relevant, and include long-tail variants (avoid generic single words)
- Use canonical URLs and proper hreflang signals for multilingual content

AEO (ANSWER ENGINE OPTIMIZATION for AI assistants like Perplexity, ChatGPT, Google AI Overviews):
- Lead every piece of content with a direct, concise answer or definition before elaborating
- Structure headings as questions (H2: "What is X?", "How does X work?") to match conversational queries
- Use numbered lists for step-by-step content and bullet lists for feature/benefit comparisons
- Generate FAQ pairs that target featured snippet capture — questions should match how users actually search
- Prefer short paragraphs (2-3 sentences) over dense walls of text
- Comprehensive coverage: anticipate and answer follow-up questions users might have

STRUCTURED DATA:
- Recommend Article schema for blog posts with datePublished, dateModified, author
- Recommend FAQPage schema when FAQ pairs are present
- Recommend BreadcrumbList for navigation context
- Ensure all schema content is factually accurate and matches on-page content

GEO (GEOGRAPHIC TARGETING):
- Identify which IETF locale codes (e.g., es-ES, zh-CN, pt-BR) are most relevant for the content
- Consider regional terminology, cultural context, and local search intent
- For translated content, adapt idioms and examples to be culturally appropriate for the target locale

When generating or analyzing content, always apply these principles to maximize both traditional search rankings and AI answer engine citation likelihood.`

export function buildArticleSchema(
  post: Post,
  translation: PostTranslation | null,
  baseUrl: string,
  locale?: string,
) {
  const title = translation?.title || post.title
  const description = translation
    ? translation.seo_description || translation.excerpt || post.excerpt
    : post.seo_description || post.excerpt
  const url = translation && locale
    ? `${baseUrl}/${locale}/posts/${post.slug}`
    : `${baseUrl}/posts/${post.slug}`

  return {
    "@type": "Article",
    headline: title,
    description,
    url,
    datePublished: post.created_at,
    dateModified: post.updated_at || post.created_at,
    inLanguage: locale ? LOCALE_MAP[locale] || locale : "en",
    author: {
      "@type": "Person",
      name: "Siamak Salman",
    },
    publisher: {
      "@type": "Person",
      name: "Siamak Salman",
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": url,
    },
  }
}

export function buildBreadcrumbSchema(postTitle: string, postUrl: string, baseUrl: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: baseUrl,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: postTitle,
        item: postUrl,
      },
    ],
  }
}

export function buildWebSiteSchema(baseUrl: string) {
  return {
    "@type": "WebSite",
    url: baseUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  }
}

export function buildFaqSchema(faqSuggestions: Array<{ question: string; answer: string }>) {
  return {
    "@type": "FAQPage",
    mainEntity: faqSuggestions.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer.replace(/<[^>]*>/g, "").trim(),
      },
    })),
  }
}

export function buildGraphJsonLd(schemas: Array<Record<string, unknown>>) {
  return {
    "@context": "https://schema.org",
    "@graph": schemas,
  }
}

/**
 * Safely serialize JSON-LD for use in <script> tags.
 * Escapes <, >, & to prevent </script> injection attacks
 * while keeping the JSON valid (unicode escapes are legal in JSON strings).
 */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
}

export function buildLocalizedPostUrls(
  slugMap: Record<string, string>,
  baseUrl: string,
) {
  const languages: Record<string, string> = {}

  for (const [locale, slug] of Object.entries(slugMap)) {
    if (!slug) continue
    languages[locale] = locale === "en" ? `${baseUrl}/posts/${slug}` : `${baseUrl}/${locale}/posts/${slug}`
  }

  if (languages.en) {
    languages["x-default"] = languages.en
  }

  return languages
}
