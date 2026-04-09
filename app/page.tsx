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
    <div className="min-h-screen">
      <JsonLdScript data={jsonLd} />

      <div className="max-w-4xl mx-auto px-6 md:px-10">

        {/* ── Hero ── */}
        <section className="pt-20 md:pt-28 pb-14 md:pb-20">
          <h1 className="font-serif text-[3.5rem] md:text-[5rem] lg:text-[6rem] leading-[0.92] tracking-tight mb-5">
            Siamak<br />Salman
          </h1>

          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-6">
            Fractional CTO · Writer
          </p>

          <p className="text-sm leading-[1.8] text-muted-foreground max-w-sm mb-10">
            I write about technology, leadership, and building things that actually matter.
            Systems, teams, and the ideas behind both.
          </p>

          <a
            href="#posts"
            className="inline-block border border-foreground px-7 py-2.5 font-serif text-lg italic hover:bg-foreground hover:text-background transition-colors"
          >
            Read.
          </a>
        </section>

        {/* ── Posts ── */}
        <section id="posts">
          <Suspense
            fallback={
              <div className="border-t border-border">
                {Array(3).fill(0).map((_, i) => (
                  <div key={i} className="border-b border-border py-8 space-y-3">
                    <div className="h-24 bg-muted animate-pulse" />
                    <div className="h-5 bg-muted animate-pulse w-3/4" />
                    <div className="h-3 bg-muted animate-pulse w-32" />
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
        <section className="border-t border-border py-14">
          <p className="text-xs text-muted-foreground mb-5">
            Get an email when there is a new article
          </p>
          <div className="flex items-end gap-4 max-w-sm">
            <input
              type="email"
              placeholder="your email"
              className="flex-1 border-b border-border bg-transparent text-sm py-2 outline-none placeholder:text-muted-foreground/40 focus:border-foreground transition-colors"
            />
            <button
              type="button"
              className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-5 py-2 hover:bg-foreground hover:text-background transition-colors shrink-0"
            >
              Subscribe
            </button>
          </div>
        </section>

      </div>
    </div>
  )
}
