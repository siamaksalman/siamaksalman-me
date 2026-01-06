import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import type { Metadata } from "next"
import { Suspense } from "react"
import { LanguageSelector } from "@/components/language-selector"
import { TranslatedPostContent } from "@/components/translated-post-content"

export async function generateStaticParams() {
  const posts = await sql`SELECT slug FROM posts WHERE published = true`
  return posts.map((post) => ({ slug: post.slug }))
}

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ lang?: string }>
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const { lang } = await searchParams

  const [post] = await sql`
    SELECT * FROM posts 
    WHERE slug = ${slug} AND published = true
  `

  if (!post) {
    return {
      title: "Post Not Found",
    }
  }

  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"
  const postUrl = `${baseUrl}/posts/${slug}`
  const langParam = lang && lang !== "en" ? `?lang=${lang}` : ""
  const fullUrl = `${postUrl}${langParam}`

  let title = post.title
  let description = post.excerpt

  if (lang && lang !== "en") {
    try {
      const [translation] = await sql`
        SELECT title, excerpt, seo_title, seo_description 
        FROM post_translations 
        WHERE post_id = ${post.id} AND language_code = ${lang}
      `
      if (translation) {
        title = translation.seo_title || translation.title || post.title
        description = translation.seo_description || translation.excerpt || post.excerpt
      }
    } catch (error) {
      console.error("[v0] Error fetching translation metadata:", error)
    }
  }

  return {
    title,
    description,
    keywords: title.split(" "),
    authors: [{ name: "Siamak Salman" }],
    openGraph: {
      type: "article",
      title,
      description,
      url: fullUrl,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: ["Siamak Salman"],
      locale: lang || "en",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      creator: "@siamaksalman",
    },
    alternates: {
      canonical: postUrl,
      languages: {
        en: postUrl,
        es: `${postUrl}?lang=es`,
        fr: `${postUrl}?lang=fr`,
        de: `${postUrl}?lang=de`,
        it: `${postUrl}?lang=it`,
        pt: `${postUrl}?lang=pt`,
        ar: `${postUrl}?lang=ar`,
        zh: `${postUrl}?lang=zh`,
        ja: `${postUrl}?lang=ja`,
        ko: `${postUrl}?lang=ko`,
      },
    },
  }
}

export default async function PostPage({ params }: PageProps) {
  const { slug } = await params

  const [post] = await sql`
    SELECT * FROM posts 
    WHERE slug = ${slug} AND published = true
  `

  if (!post) {
    notFound()
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    articleBody: post.content,
    url: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/posts/${slug}`,
    datePublished: post.created_at,
    dateModified: post.updated_at || post.created_at,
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
      "@id": `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/posts/${slug}`,
    },
  }

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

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
              <LanguageSelector />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-8 py-12">
        <Suspense fallback={<div className="h-96 bg-muted animate-pulse rounded-lg" />}>
          <TranslatedPostContent post={post} />
        </Suspense>
      </main>
    </div>
  )
}
