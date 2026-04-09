import { sql } from "@/lib/db"
import type { Metadata } from "next"
import { Suspense } from "react"
import { TranslatedPostList } from "@/components/translated-post-list"
import { serializeJsonLd } from "@/lib/seo"

export const metadata: Metadata = {
  title: "Home",
  description: "Insights on technology, leadership, and building things that matter — by Siamak Salman.",
  openGraph: {
    title: "SB — Siamak Salman",
    description: "Writing on technology, leadership, and building things that matter.",
  },
}

export const revalidate = 0
export const dynamic = "force-dynamic"

function JsonLdScript({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
}

export default async function HomePage() {
  const posts = await sql`
    SELECT * FROM posts
    WHERE published = true
    ORDER BY created_at DESC
  `

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "SB — Siamak Salman",
    description: "Writing on technology, leadership, and building things that matter.",
    url: process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000",
    author: { "@type": "Person", name: "Siamak Salman" },
    blogPost: posts.map((post) => ({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      url: `${process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"}/posts/${post.slug}`,
      datePublished: post.created_at,
      dateModified: post.updated_at || post.created_at,
      author: { "@type": "Person", name: "Siamak Salman" },
    })),
  }

  return (
    <div className="min-h-screen flex flex-col">
      <JsonLdScript data={jsonLd} />

      <header className="border-b border-border">
        <div className="max-w-2xl mx-auto px-6 py-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="font-serif text-xl italic text-gold">SB</span>
            <span className="text-border">·</span>
            <span className="font-mono text-[11px] tracking-widest uppercase text-muted-foreground">
              Siamak Salman
            </span>
          </div>
          <a
            href="https://siamaksalman.me"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/60 hover:text-gold transition-colors"
          >
            About ↗
          </a>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto px-6 py-14 w-full">
        <div className="flex items-center justify-between mb-6">
          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">Writing</p>
          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/50">
            {posts.length} {posts.length === 1 ? "post" : "posts"}
          </p>
        </div>

        <div className="border-t border-border">
          <Suspense
            fallback={
              <div>
                {Array(4).fill(0).map((_, i) => (
                  <div key={i} className="border-b border-border py-5 flex items-center gap-4">
                    <div className="w-4 h-2.5 bg-muted animate-pulse" />
                    <div className="flex-1 h-4 bg-muted animate-pulse" />
                    <div className="w-16 h-2.5 bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            }
          >
            <TranslatedPostList initialPosts={posts} />
          </Suspense>
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="max-w-2xl mx-auto px-6 py-5">
          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/40">
            © {new Date().getFullYear()} Siamak Salman
          </p>
        </div>
      </footer>
    </div>
  )
}
