import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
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
  buildHreflangAlternates,
  serializeJsonLd,
} from "@/lib/seo"

export async function generateStaticParams() {
  const posts = await sql`SELECT slug FROM posts WHERE published = true`
  return posts.map((post) => ({ slug: post.slug }))
}

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  const postUrl = `${baseUrl}/posts/${slug}`

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) return { title: "Post Not Found" }

  const allTranslations = await sql`
    SELECT locale_code FROM post_translations WHERE post_id = ${post.id}
  `
  const availableLocales = allTranslations.map((t: { locale_code: string }) => t.locale_code)
  const hreflangAlternates = buildHreflangAlternates(slug, availableLocales, baseUrl)

  return {
    title: post.title,
    description: post.excerpt,
    keywords: post.seo_keywords || [],
    authors: [{ name: "Siamak Salman" }],
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: postUrl,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: ["Siamak Salman"],
      locale: "en",
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      creator: "@siamaksalman",
    },
    alternates: {
      canonical: postUrl,
      languages: hreflangAlternates,
    },
  }
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  const postUrl = `${baseUrl}/posts/${slug}`

  const [post] = await sql`SELECT * FROM posts WHERE slug = ${slug} AND published = true`
  if (!post) notFound()

  const schemas = [
    buildArticleSchema(post, null, baseUrl),
    buildBreadcrumbSchema(post.title, postUrl, baseUrl),
    buildWebSiteSchema(baseUrl),
  ]
  if (post.faq_suggestions?.length) schemas.push(buildFaqSchema(post.faq_suggestions))
  const jsonLd = buildGraphJsonLd(schemas)

  return (
    <div className="min-h-screen">
      {/* serializeJsonLd escapes <, >, & — safe against </script> injection */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <header className="border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-5xl mx-auto px-8 py-5 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <Link href="/" className="font-serif text-xl font-black italic text-gold tracking-tight hover:opacity-80 transition-opacity">
              SB
            </Link>
            <div className="h-4 w-px bg-border" />
            <Link
              href="/"
              className="inline-flex items-center gap-2 font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3 w-3" />
              All posts
            </Link>
          </div>
          <Suspense fallback={<div className="h-8 w-28 bg-muted animate-pulse" />}>
            <LanguageSelector postSlug={slug} />
          </Suspense>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-8 py-14 max-w-[72ch] lg:max-w-5xl">
        <div className="max-w-[68ch]">
          <TranslatedPostContent post={post} translation={null} />
        </div>
      </main>
    </div>
  )
}
