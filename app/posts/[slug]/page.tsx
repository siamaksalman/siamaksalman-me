import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import Link from "next/link"
import type { Metadata } from "next"
import { Suspense } from "react"
import { LanguageSelector } from "@/components/language-selector"
import { TranslatedPostContent } from "@/components/translated-post-content"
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
import { FEED_ALTERNATE_TYPES, getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function generateStaticParams() {
  if (!process.env.DATABASE_URL) {
    return []
  }

  const posts = (await sql`SELECT slug FROM posts WHERE published = true`) as Array<{ slug: string }>
  return posts.map((post: { slug: string }) => ({ slug: post.slug }))
}

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const baseUrl = getSiteUrl()
  const postUrl = `${baseUrl}/posts/${slug}`

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) return { title: "Post Not Found", robots: { index: false, follow: false } }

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

  const metaTitle = post.seo_title || post.title
  const metaDescription = post.seo_description || post.excerpt

  return {
    title: metaTitle,
    description: metaDescription,
    keywords: post.seo_keywords || [],
    authors: [{ name: "Siamak Salman" }],
    openGraph: {
      type: "article",
      title: metaTitle,
      description: metaDescription,
      url: postUrl,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: ["Siamak Salman"],
      siteName: SITE_NAME,
      section: "Writing",
      locale: "en_US",
      alternateLocale: allTranslations.map((t) => toOgLocale(t.locale_code)),
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
    },
    alternates: {
      canonical: postUrl,
      languages: hreflangAlternates,
      types: FEED_ALTERNATE_TYPES,
    },
  }
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params
  const baseUrl = getSiteUrl()
  const postUrl = `${baseUrl}/posts/${slug}`

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) notFound()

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
    WHERE published = true AND created_at < ${post.created_at}
    ORDER BY created_at DESC LIMIT 1
  `
  const [nextPost] = await sql`
    SELECT slug FROM posts
    WHERE published = true AND created_at > ${post.created_at}
    ORDER BY created_at ASC LIMIT 1
  `

  const schemas: Array<Record<string, unknown>> = [
    buildArticleSchema(post, null, baseUrl),
    buildBreadcrumbSchema(post.title, postUrl, baseUrl),
    buildWebSiteSchema(baseUrl),
  ]
  if (post.faq_suggestions?.length) schemas.push(buildFaqSchema(post.faq_suggestions))
  const jsonLd = buildGraphJsonLd(schemas)

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="max-w-4xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">
          <Link href="/" className="font-serif text-sm italic text-foreground hover:text-gold transition-colors">
            Siamak Salman
          </Link>

          <div className="flex items-center gap-1">
            <Link
              href={prevPost ? `/posts/${prevPost.slug}` : "/"}
              aria-label="Previous post"
              className="w-8 h-8 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
            >
              ←
            </Link>
            <Link
              href={nextPost ? `/posts/${nextPost.slug}` : "/"}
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
        <TranslatedPostContent post={post} translation={null} url={postUrl} />
      </main>
    </div>
  )
}
