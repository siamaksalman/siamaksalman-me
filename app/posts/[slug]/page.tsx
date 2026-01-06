import { sql } from "@/lib/db"
import { notFound } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import ReactMarkdown from "react-markdown"
import type { Metadata } from "next"

export async function generateStaticParams() {
  const posts = await sql`SELECT slug FROM posts WHERE published = true`
  return posts.map((post) => ({ slug: post.slug }))
}

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params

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

  return {
    title: post.title,
    description: post.excerpt,
    keywords: post.title.split(" "),
    authors: [{ name: "Siamak Salman" }],
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: postUrl,
      publishedTime: post.created_at,
      modifiedTime: post.updated_at || post.created_at,
      authors: ["Siamak Salman"],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      creator: "@siamaksalman",
    },
    alternates: {
      canonical: postUrl,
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
          <Link
            href="/"
            className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to all posts
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-8 py-12">
        <article>
          <Card>
            <CardHeader>
              <CardTitle className="text-4xl text-balance">{post.title}</CardTitle>
              <p className="text-muted-foreground mt-4">
                Published on {new Date(post.created_at).toLocaleDateString()}
              </p>
            </CardHeader>
            <CardContent className="prose prose-neutral dark:prose-invert max-w-none">
              <ReactMarkdown>{post.content}</ReactMarkdown>
            </CardContent>
          </Card>
        </article>
      </main>
    </div>
  )
}
