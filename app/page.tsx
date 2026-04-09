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
    <div className="min-h-screen">
      <JsonLdScript data={jsonLd} />

      {/* ── Masthead ── */}
      <header className="border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-5xl mx-auto px-8 py-7 flex items-center justify-between">
          <div className="flex items-center gap-5">
            <span className="font-serif text-2xl font-black italic text-gold tracking-tight">SB</span>
            <div className="h-5 w-px bg-border" />
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground leading-tight">
                Siamak Salman
              </p>
              <p className="font-mono text-[9px] tracking-[0.15em] uppercase text-muted-foreground/50 leading-tight">
                Fractional CTO &amp; Writer
              </p>
            </div>
          </div>
          <a
            href="https://siamaksalman.me"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-gold transition-colors duration-200"
          >
            siamaksalman.me ↗
          </a>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="max-w-5xl mx-auto px-8 pt-16 pb-10 animate-fade-up">
        <h1 className="font-serif text-5xl md:text-7xl font-bold leading-[1.05] tracking-tight text-balance">
          Thoughts on<br />
          <em className="italic font-normal text-gold">Technology</em>{" "}
          &amp; Leadership
        </h1>
        <p className="font-mono text-xs tracking-[0.15em] uppercase text-muted-foreground mt-6">
          Writing on building teams, systems, and things that matter
        </p>
        <div className="mt-8 h-px bg-gradient-to-r from-gold/60 via-gold/20 to-transparent" />
      </section>

      {/* ── Post list ── */}
      <main className="max-w-5xl mx-auto px-8 pb-24">
        <Suspense
          fallback={
            <div>
              {Array(4).fill(0).map((_, i) => (
                <div key={i} className="border-b border-border py-8 flex gap-8">
                  <div className="w-6 h-3 bg-muted animate-pulse mt-1" />
                  <div className="flex-1 space-y-3">
                    <div className="h-3 bg-muted animate-pulse w-24" />
                    <div className="h-7 bg-muted animate-pulse w-3/4" />
                    <div className="h-3 bg-muted animate-pulse w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          }
        >
          <TranslatedPostList initialPosts={posts} />
        </Suspense>
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-border/40 max-w-5xl mx-auto px-8 py-8 flex items-center justify-between">
        <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/50">
          © {new Date().getFullYear()} Siamak Salman
        </span>
        <span className="font-mono text-[10px] tracking-widest uppercase text-gold/40">SB</span>
      </footer>
    </div>
  )
}
