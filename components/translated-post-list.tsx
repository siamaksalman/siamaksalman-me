"use client"

import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useEffect, useState } from "react"

interface Post {
  id: number
  title: string
  slug: string
  excerpt: string
  created_at: string
  published: boolean
}

interface Translation {
  title: string
  excerpt: string
  slug: string
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function TranslatedPostList({ initialPosts }: { initialPosts: Post[] }) {
  const searchParams = useSearchParams()
  const currentLang = searchParams.get("lang") || "en"
  const [posts] = useState<Post[]>(initialPosts)
  const [translations, setTranslations] = useState<Record<number, Translation>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (currentLang === "en") {
      setTranslations({})
      return
    }

    const fetchTranslations = async () => {
      setLoading(true)
      const translationsMap: Record<number, Translation> = {}
      try {
        await Promise.all(
          posts.map(async (post) => {
            const response = await fetch(`/api/posts/${post.id}/translations/${currentLang}`)
            if (response.ok) {
              translationsMap[post.id] = await response.json()
            }
          }),
        )
        setTranslations(translationsMap)
      } catch (error) {
        console.error("[v0] Error fetching translations:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchTranslations()
  }, [currentLang, posts])

  if (posts.length === 0) {
    return (
      <div className="py-24 text-center border-t border-border">
        <p className="font-mono text-xs tracking-widest uppercase text-muted-foreground">
          No posts yet — check back soon
        </p>
      </div>
    )
  }

  return (
    <div>
      {posts.map((post, index) => {
        const translation = translations[post.id]
        const displayTitle = translation?.title || post.title
        const displayExcerpt = translation?.excerpt || post.excerpt
        const displaySlug = translation?.slug || post.slug
        const isTranslated = currentLang !== "en" && !!translation
        const href = currentLang !== "en" ? `/posts/${displaySlug}?lang=${currentLang}` : `/posts/${displaySlug}`
        const num = String(index + 1).padStart(2, "0")

        return (
          <Link key={post.id} href={href} className="block">
            <article className={`post-entry animate-fade-up group relative border-b border-border py-8 pl-0 transition-colors duration-300 hover:border-gold/40`}>
              {/* Gold left accent bar */}
              <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-gold scale-y-0 group-hover:scale-y-100 transition-transform duration-300 origin-top" />

              <div className="flex items-start gap-6 pl-5">
                {/* Index */}
                <span className="font-mono text-[10px] text-gold/50 group-hover:text-gold/80 transition-colors pt-1.5 w-5 shrink-0 tabular-nums">
                  {num}
                </span>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1.5">
                    <time className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
                      {formatDate(post.created_at)}
                    </time>
                    {isTranslated && (
                      <span className="font-mono text-[9px] tracking-widest uppercase text-gold/60 border border-gold/30 px-1.5 py-0.5">
                        Translated
                      </span>
                    )}
                  </div>
                  <h2 className="font-serif text-xl md:text-2xl font-bold leading-snug tracking-tight text-balance group-hover:text-gold transition-colors duration-200">
                    {displayTitle}
                  </h2>
                  <p className="font-mono text-xs text-muted-foreground mt-2 leading-relaxed line-clamp-2 max-w-2xl">
                    {displayExcerpt}
                  </p>
                </div>

                {/* Arrow */}
                <span className="font-mono text-muted-foreground group-hover:text-gold group-hover:translate-x-1.5 transition-all duration-200 pt-1 shrink-0 text-sm">
                  →
                </span>
              </div>
            </article>
          </Link>
        )
      })}

      {loading && (
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground text-center py-4">
          Loading translations…
        </p>
      )}
    </div>
  )
}
