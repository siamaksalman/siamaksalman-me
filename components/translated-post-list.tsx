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
      <div className="py-20 text-center">
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
          No posts yet
        </p>
      </div>
    )
  }

  return (
    <div>
      {posts.map((post, index) => {
        const translation = translations[post.id]
        const displayTitle = translation?.title || post.title
        const displaySlug = translation?.slug || post.slug
        const isTranslated = currentLang !== "en" && !!translation
        const href = currentLang !== "en" ? `/posts/${displaySlug}?lang=${currentLang}` : `/posts/${displaySlug}`
        const num = String(index + 1).padStart(2, "0")

        return (
          <article key={post.id} className="post-entry animate-fade-up border-b border-border">
            <Link
              href={href}
              className="flex items-baseline gap-4 py-5 group hover:bg-accent/50 transition-colors -mx-2 px-2"
            >
              <span className="font-mono text-[10px] text-muted-foreground/40 tabular-nums w-5 shrink-0 pt-0.5">
                {num}
              </span>

              <span className="flex-1 font-serif text-base md:text-lg leading-snug group-hover:text-gold transition-colors">
                {displayTitle}
                {isTranslated && (
                  <span className="ml-2 font-mono text-[9px] tracking-widest uppercase text-gold/60 border border-gold/30 px-1 py-0.5 align-middle">
                    TR
                  </span>
                )}
              </span>

              <time className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/50 shrink-0">
                {formatDate(post.created_at)}
              </time>
            </Link>
          </article>
        )
      })}

      {loading && (
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground text-center py-4">
          Loading…
        </p>
      )}
    </div>
  )
}
