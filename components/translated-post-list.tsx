"use client"

import { useSearchParams } from "next/navigation"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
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

export function TranslatedPostList({ initialPosts }: { initialPosts: Post[] }) {
  const searchParams = useSearchParams()
  const currentLang = searchParams.get("lang") || "en"
  const [posts, setPosts] = useState<Post[]>(initialPosts)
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
              const translation = await response.json()
              translationsMap[post.id] = translation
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

  return (
    <div className="space-y-6">
      {posts.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">No posts published yet. Check back soon!</p>
          </CardContent>
        </Card>
      ) : (
        posts.map((post) => {
          const translation = translations[post.id]
          const displayTitle = translation?.title || post.title
          const displayExcerpt = translation?.excerpt || post.excerpt
          const displaySlug = translation?.slug || post.slug
          const isTranslated = currentLang !== "en" && !!translation

          return (
            <Link
              key={post.id}
              href={currentLang !== "en" ? `/posts/${displaySlug}?lang=${currentLang}` : `/posts/${displaySlug}`}
            >
              <Card className="hover:border-primary transition-colors cursor-pointer">
                <CardHeader>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <CardTitle className="text-balance">{displayTitle}</CardTitle>
                      {isTranslated && (
                        <Badge variant="secondary" className="mt-2">
                          Translated
                        </Badge>
                      )}
                    </div>
                    <Badge variant="outline">{new Date(post.created_at).toLocaleDateString()}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground text-pretty leading-relaxed">{displayExcerpt}</p>
                </CardContent>
              </Card>
            </Link>
          )
        })
      )}
      {loading && currentLang !== "en" && (
        <div className="text-center text-sm text-muted-foreground">Loading translations...</div>
      )}
    </div>
  )
}
