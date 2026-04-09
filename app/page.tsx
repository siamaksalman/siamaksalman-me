import { sql } from "@/lib/db"
import type { Metadata } from "next"
import { Suspense } from "react"
import { TranslatedPostList } from "@/components/translated-post-list"
import { serializeJsonLd } from "@/lib/seo"

export const metadata: Metadata = {
  title: "Home",
  description: "Insights on technology, leadership, and building things that matter — by Siamak Salman.",
  openGraph: {
    title: "Siamak Salman",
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
    SELECT id, title, slug, excerpt, content, created_at, published
    FROM posts
    WHERE published = true
    ORDER BY created_at DESC
  `

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Siamak Salman",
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
    <div className="min-h-screen bg-background">
      <JsonLdScript data={jsonLd} />

      <div className="max-w-lg mx-auto px-6">
        {/* ── Hero ── */}
        <section className="pt-16 pb-10">
          <h1 className="font-serif text-[3.5rem] md:text-[4.5rem] leading-[1] tracking-tight mb-4">
            Siamak<br />Salman
          </h1>

          <p className="text-xs text-muted-foreground mb-6">Fractional CTO · Writer</p>

          <p className="text-sm leading-relaxed text-muted-foreground max-w-xs mb-10">
            I write about technology, leadership, and building things that actually matter.
            Systems, teams, and the ideas behind both.
          </p>

          <a
            href="#posts"
            className="inline-block border border-foreground px-6 py-2 font-serif text-base italic hover:bg-foreground hover:text-background transition-colors"
          >
            Read.
          </a>
        </section>

        {/* ── Post list ── */}
        <section id="posts" className="pb-16">
          <Suspense
            fallback={
              <div className="border-t border-border">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="border-b border-border py-8 space-y-3">
                    <div className="h-24 bg-muted animate-pulse" />
                    <div className="h-5 bg-muted animate-pulse w-3/4" />
                    <div className="h-3 bg-muted animate-pulse w-24" />
                    <div className="h-3 bg-muted animate-pulse w-full" />
                    <div className="h-3 bg-muted animate-pulse w-2/3" />
                  </div>
                ))}
              </div>
            }
          >
            <TranslatedPostList initialPosts={posts} />
          </Suspense>
        </section>

        {/* ── Email subscription ── */}
        <section className="border-t border-border py-12">
          <p className="text-xs text-muted-foreground mb-4">Get an email when there is a new article</p>
          <form className="flex items-end gap-4" onSubmit={(e) => e.preventDefault()}>
            <div className="flex-1">
              <input
                type="email"
                placeholder="your email"
                className="w-full border-b border-border bg-transparent text-sm py-2 outline-none placeholder:text-muted-foreground/50 focus:border-foreground transition-colors"
              />
            </div>
            <button
              type="submit"
              className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-4 py-2 hover:bg-foreground hover:text-background transition-colors shrink-0"
            >
              Subscribe
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
