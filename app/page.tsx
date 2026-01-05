import { sql } from "@/lib/db"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import Link from "next/link"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Home",
  description: "Explore our collection of AI-powered blog posts covering technology, innovation, and insights.",
  openGraph: {
    title: "AI Blog Platform - Latest Posts",
    description: "Explore our collection of AI-powered blog posts",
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
    name: "AI Blog Platform",
    description: "A powerful blogging platform with AI-powered content generation",
    url: process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      url: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/posts/${post.slug}`,
      datePublished: post.created_at,
      author: {
        "@type": "Organization",
        name: "AI Blog Platform",
      },
    })),
  }

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-4xl mx-auto px-8 py-6">
          <h1 className="text-3xl font-bold">AI Blog Platform</h1>
          <p className="text-muted-foreground mt-2">Powered by AI-generated content</p>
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
