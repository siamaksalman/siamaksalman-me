import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { Suspense } from "react"
import { LanguageSelector } from "@/components/language-selector"
import { TranslatedPostContent } from "@/components/translated-post-content"
import { SUPPORTED_LANGUAGES } from "@/lib/types"
import {
  buildArticleSchema,
  buildBreadcrumbSchema,
  buildWebSiteSchema,
  buildFaqSchema,
  buildGraphJsonLd,
  buildLocalizedPostUrls,
  serializeJsonLd,
  toOgLocale,
} from "@/lib/seo"
import type { PostTranslation } from "@/lib/types"
import { FEED_ALTERNATE_TYPES, getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"

export const dynamic = "force-static"

const VALID_LOCALES: string[] = SUPPORTED_LANGUAGES
  .filter((l) => l.locale !== "en")
  .map((l) => l.locale)

interface PageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateStaticParams() {

  const translations = (await sql`
    SELECT DISTINCT pt.locale_code, p.slug
    FROM post_translations pt
    JOIN posts p ON pt.post_id = p.id
    WHERE p.published = true
  `) as Array<{ locale_code: string; slug: string }>
  return translations.map((t: { locale_code: string; slug: string }) => ({ locale: t.locale_code, slug: t.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const baseUrl = getSiteUrl()
  const notFoundMetadata: Metadata = { title: "Post Not Found", robots: { index: false, follow: false } }

  if (!VALID_LOCALES.includes(locale)) return notFoundMetadata

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) return notFoundMetadata

  const [translation] = await sql`
    SELECT title, excerpt, seo_title, seo_description, seo_keywords
    FROM post_translations
    WHERE post_id = ${post.id} AND locale_code = ${locale}
  `
  // The page 404s without a translation; don't emit a canonical/OG card for it.
  if (!translation) return notFoundMetadata

  const title = translation?.seo_title || translation?.title || post.title
  const description = translation?.seo_description || translation?.excerpt || post.excerpt
  const keywords = translation?.seo_keywords || []

  const allTranslations = (await sql`
    SELECT locale_code FROM post_translations WHERE post_id = ${post.id}
  `) as Array<{ locale_code: string }>
  const hreflangAlternates = buildLocalizedPostUrls(
    {
      en: post.slug,
      ...Object.fromEntries(allTranslations.map((t: { locale_code: string }) => [t.locale_code, post.slug])),
    },
    baseUrl,
  )

  return {
    title,
    description,
    keywords,
    authors: [{ name: "Siamak Salman" }],
    openGraph: {
      type: "article",
      title,
      description,
      url: `${baseUrl}/${locale}/posts/${slug}`,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: ["Siamak Salman"],
      siteName: SITE_NAME,
      section: "Writing",
      locale: toOgLocale(locale),
      alternateLocale: ["en", ...allTranslations.map((t) => t.locale_code)]
        .filter((l) => l !== locale)
        .map(toOgLocale),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
    },
    alternates: {
      canonical: `${baseUrl}/${locale}/posts/${slug}`,
      languages: hreflangAlternates,
      types: FEED_ALTERNATE_TYPES,
    },
  }
}

export default async function LocalePostPage({ params }: PageProps) {
  const { locale, slug } = await params
  const baseUrl = getSiteUrl()

  const localeCode = locale as (typeof VALID_LOCALES)[number]

  if (!VALID_LOCALES.includes(localeCode)) notFound()

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) notFound()

  const [translation] = await sql`
    SELECT * FROM post_translations
    WHERE post_id = ${post.id} AND locale_code = ${locale}
  `
  if (!translation) notFound()

  const allTranslations = await sql`
    SELECT locale_code FROM post_translations WHERE post_id = ${post.id}
  `
  const languageLinks = buildLocalizedPostUrls(
    {
      en: post.slug,
      ...Object.fromEntries(
        (allTranslations as { locale_code: string; slug: string }[]).map((t) => [t.locale_code, post.slug]),
      ),
    },
    baseUrl,
  )

  // Adjacent posts for prev/next navigation
  const [prevPost] = await sql`
    SELECT slug FROM posts
    WHERE published = true AND id IN (SELECT post_id FROM post_translations WHERE locale_code = ${locale})
      AND created_at < ${post.created_at}
    ORDER BY created_at DESC LIMIT 1
  `
  const [nextPost] = await sql`
    SELECT slug FROM posts
    WHERE published = true AND id IN (SELECT post_id FROM post_translations WHERE locale_code = ${locale})
      AND created_at > ${post.created_at}
    ORDER BY created_at ASC LIMIT 1
  `

  const postUrl = `${baseUrl}/${locale}/posts/${slug}`
  const displayTitle = (translation as PostTranslation | undefined)?.title || post.title

  const schemas: Array<Record<string, unknown>> = [
    buildArticleSchema(post, translation as PostTranslation | null, baseUrl, locale),
    buildBreadcrumbSchema(displayTitle, postUrl, baseUrl),
    buildWebSiteSchema(baseUrl),
  ]
  if ((translation as PostTranslation | undefined)?.faq_suggestions?.length) {
    schemas.push(buildFaqSchema((translation as PostTranslation).faq_suggestions!))
  }
  const jsonLdString = serializeJsonLd(buildGraphJsonLd(schemas))

  return (
    <div className="min-h-screen">
      <JsonLdScript jsonLd={jsonLdString} />

      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="max-w-4xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">
          <Link href="/" className="font-serif text-sm italic text-foreground hover:text-gold transition-colors">
            Siamak Salman
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href={prevPost ? `/${locale}/posts/${prevPost.slug}` : "/"}
              aria-label="Previous post"
              className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            >
              ←
            </Link>
            <Link
              href={nextPost ? `/${locale}/posts/${nextPost.slug}` : "/"}
              aria-label="Next post"
              className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            >
              →
            </Link>
            <div className="ml-3">
              <Suspense fallback={<div className="h-6 w-20 bg-muted animate-pulse" />}>
                <LanguageSelector languageLinks={languageLinks} />
              </Suspense>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 md:px-10 py-12 md:py-16">
        <TranslatedPostContent post={post} translation={translation as PostTranslation | null} url={postUrl} />
      </main>
    </div>
  )
}

// Isolated component for JSON-LD injection — content sanitized via serializeJsonLd
function JsonLdScript({ jsonLd }: { jsonLd: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
}

export const dynamicParams = false
