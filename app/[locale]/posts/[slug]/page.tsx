import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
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
  buildHreflangAlternates,
  serializeJsonLd,
} from "@/lib/seo"
import type { PostTranslation } from "@/lib/types"

const VALID_LOCALES = SUPPORTED_LANGUAGES
  .filter((l) => l.locale !== "en")
  .map((l) => l.locale)

interface PageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateStaticParams() {
  const translations = await sql`
    SELECT pt.locale_code, p.slug
    FROM post_translations pt
    JOIN posts p ON pt.post_id = p.id
    WHERE p.published = true
  `
  return translations.map((t) => ({ locale: t.locale_code as string, slug: t.slug as string }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { locale, slug } = await params
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) return { title: "Post Not Found" }

  const [translation] = await sql`
    SELECT title, excerpt, seo_title, seo_description, seo_keywords
    FROM post_translations
    WHERE post_id = ${post.id} AND locale_code = ${locale}
  `

  const title = translation?.seo_title || translation?.title || post.title
  const description = translation?.seo_description || translation?.excerpt || post.excerpt
  const keywords = translation?.seo_keywords || []

  const allTranslations = await sql`
    SELECT locale_code FROM post_translations WHERE post_id = ${post.id}
  `
  const availableLocales = (allTranslations as { locale_code: string }[]).map((t) => t.locale_code)
  const hreflangAlternates = buildHreflangAlternates(slug, availableLocales, baseUrl)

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
      locale,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: "@siamaksalman",
    },
    alternates: {
      canonical: `${baseUrl}/posts/${slug}`,
      languages: hreflangAlternates,
    },
  }
}

export default async function LocalePostPage({ params }: PageProps) {
  const { locale, slug } = await params
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

  if (!VALID_LOCALES.includes(locale)) notFound()

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) notFound()

  const [translation] = await sql`
    SELECT * FROM post_translations
    WHERE post_id = ${post.id} AND locale_code = ${locale}
  `

  const postUrl = `${baseUrl}/${locale}/posts/${slug}`
  const displayTitle = (translation as PostTranslation | undefined)?.title || post.title

  const schemas = [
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

      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-4xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to all posts
            </Link>
            <Suspense fallback={<div className="h-9 w-32 bg-muted animate-pulse rounded-md" />}>
              <LanguageSelector postSlug={slug} />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-8 py-12">
        <TranslatedPostContent post={post} translation={translation as PostTranslation | null} />
      </main>
    </div>
  )
}

// Isolated component for JSON-LD injection — content sanitized via serializeJsonLd
function JsonLdScript({ jsonLd }: { jsonLd: string }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />
}
