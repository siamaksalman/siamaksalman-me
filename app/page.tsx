import { sql } from "@/lib/db"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import type { Metadata } from "next"
import { Suspense } from "react"
import { LanguageSelector } from "@/components/language-selector"

export const metadata: Metadata = {
  title: "Home",
  description: "Explore insights and articles on technology, innovation, and more from Siamak Salman.",
  openGraph: {
    title: "My Blog by Siamak Salman - Latest Posts",
    description: "Explore insights and articles from Siamak Salman",
  },
}

export const revalidate = 0
export const dynamic = "force-dynamic"

export default async function HomePage() {
  const posts = await sql`
    SELECT * FROM posts 
    WHERE published = true 
    ORDER BY created_at DESC
  `

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "My Blog by Siamak Salman",
    description: "Personal blog featuring insights on technology, innovation, and more",
    url: process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
    author: {
      "@type": "Person",
      name: "Siamak Salman",
    },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      url: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/posts/${post.slug}`,
      datePublished: post.created_at,
      dateModified: post.updated_at || post.created_at,
      author: {
        "@type": "Person",
        name: "Siamak Salman",
      },
    })),
  }

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-4xl mx-auto px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold">My Blog by Siamak Salman</h1>
              <p className="text-muted-foreground mt-2">Insights on technology and innovation</p>
            </div>
            <Suspense fallback={<div className="h-9 w-32 bg-muted animate-pulse rounded-md" />}>
              <LanguageSelector />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-8 py-12">
        <div className="space-y-6">
          {posts.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <p className="text-muted-foreground">No posts published yet. Check back soon!</p>
              </CardContent>
            </Card>
          ) : (
            posts.map((post) => (
              <Link key={post.id} href={`/posts/${post.slug}`}>
                <Card className="hover:border-primary transition-colors cursor-pointer">
                  <CardHeader>
                    <div className="flex items-start justify-between gap-4">
                      <CardTitle className="text-balance">{post.title}</CardTitle>
                      <Badge variant="outline">{new Date(post.created_at).toLocaleDateString()}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground text-pretty leading-relaxed">{post.excerpt}</p>
                  </CardContent>
                </Card>
              </Link>
            ))
          )}
        </div>
      </main>
    </div>
  )
}
