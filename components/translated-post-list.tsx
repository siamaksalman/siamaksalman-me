"use client"

import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { useEffect, useState } from "react"
import { PostIllustration } from "@/components/post-illustration"

// Deliberately no `content`: full post bodies would be serialized into the page payload.
export interface PostListCard {
  id: string
  title: string
  slug: string
  excerpt: string
  created_at: string
  readMinutes: number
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

export function TranslatedPostList({ initialPosts }: { initialPosts: PostListCard[] }) {
  const searchParams = useSearchParams()
  const currentLang = searchParams.get("lang") || "en"
  const posts = initialPosts
  const [translations, setTranslations] = useState<Record<string, Translation>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (currentLang === "en") return

    const fetchTranslations = async () => {
      setLoading(true)
      const translationsMap: Record<string, Translation> = {}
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

  const activeTranslations = currentLang === "en" ? {} : translations

  if (posts.length === 0) {
    return (
      <div className="border-t border-border py-16 text-center">
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">No posts yet</p>
      </div>
    )
  }

  return (
    <div className="border-t border-border">
      {posts.map((post, index) => {
        const translation = activeTranslations[post.id]
        const displayTitle = translation?.title || post.title
        const displayExcerpt = translation?.excerpt || post.excerpt
        const displaySlug = post.slug
        const isTranslated = currentLang !== "en" && !!translation
        const href = currentLang !== "en" ? `/${currentLang}/posts/${displaySlug}` : `/posts/${displaySlug}`
        const mins = post.readMinutes

        return (
          <article key={post.id} className="post-entry animate-fade-up border-b border-border py-8">
            <PostIllustration index={index} />

            <h2 className="font-serif text-xl md:text-2xl leading-snug tracking-tight mb-2">
              <Link href={href} className="hover:text-gold transition-colors">
                {displayTitle}
              </Link>
              {isTranslated && (
                <span className="ml-2 font-mono text-[9px] tracking-widest uppercase text-gold border border-gold/30 px-1 py-0.5 align-middle">
                  TR
                </span>
              )}
            </h2>

            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              {formatDate(post.created_at)} · {mins} min read
            </p>

            <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-3">
              {displayExcerpt}
            </p>

            <Link
              href={href}
              aria-label={`Continue reading: ${displayTitle}`}
              className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"
            >
              Continue reading →
            </Link>
          </article>
        )
      })}

      {loading && (
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground text-center py-6">
          Loading…
        </p>
      )}
    </div>
  )
}
