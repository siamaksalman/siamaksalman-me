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
    <div className="min-h-screen lg:flex lg:h-screen lg:overflow-hidden">
      <JsonLdScript data={jsonLd} />

      {/* ── Left sidebar ── */}
      <aside className="lg:w-[38%] xl:w-[35%] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-border flex flex-col px-8 md:px-12 lg:px-16 py-14 lg:py-20">
        {/* Top content */}
        <div>
          <h1 className="font-serif text-[3.25rem] md:text-[4.5rem] lg:text-[5rem] xl:text-[6rem] leading-[0.92] tracking-tight mb-5">
            Siamak<br />Salman
          </h1>

          <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-6">
            Fractional CTO · Writer
          </p>

          <p className="text-sm leading-[1.75] text-muted-foreground max-w-xs mb-10">
            I write about technology, leadership, and building things that actually matter.
            Systems, teams, and the ideas behind both.
          </p>

          <a
            href="#posts"
            className="inline-block border border-foreground px-7 py-2.5 font-serif text-lg italic hover:bg-foreground hover:text-background transition-colors"
          >
            Read.
          </a>
        </div>

        {/* Email subscription — bottom of sidebar */}
        <div className="mt-16 lg:mt-auto pt-10 border-t border-border">
          <p className="text-xs text-muted-foreground mb-5 leading-relaxed">
            Get an email when there is a new article
          </p>
          <div className="space-y-3">
            <input
              type="email"
              placeholder="your email"
              className="w-full border-b border-border bg-transparent text-sm py-2 outline-none placeholder:text-muted-foreground/40 focus:border-foreground transition-colors"
            />
            <button
              type="button"
              className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-5 py-2 hover:bg-foreground hover:text-background transition-colors"
            >
              Subscribe
            </button>
          </div>
        </div>
      </aside>

      {/* ── Right posts panel ── */}
      <main id="posts" className="lg:flex-1 lg:overflow-y-auto">
        <div className="px-8 md:px-12 lg:px-16 py-14 lg:py-20">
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
        </div>
      </main>
    </div>
  )
}
