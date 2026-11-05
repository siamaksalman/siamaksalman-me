"use client"

import type { AdminPostItem } from "@/lib/admin-list-utils"
import { wasUpdated } from "@/lib/admin-list-utils"
import { readTimeFromWordCount } from "@/lib/read-time"
import { SUPPORTED_LANGUAGES } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ExternalLink, Loader2, Pencil, Trash2 } from "lucide-react"

interface PostListProps {
  posts: AdminPostItem[]
  onEdit: (post: AdminPostItem) => void
  onDelete: (id: string) => void
  /** Id of the post whose full content is currently being fetched for editing. */
  loadingEditId?: string | null
}

export function PostList({ posts, onEdit, onDelete, loadingEditId = null }: PostListProps) {
  return (
    <div className="space-y-4">
      {posts.map((post) => {
        const flags = (post.translation_locales ?? []).map((locale) => ({
          locale,
          lang: SUPPORTED_LANGUAGES.find((l) => l.locale === locale),
        }))
        const seoIncomplete = !post.seo_title?.trim() || !post.seo_description?.trim()
        return (
          <Card key={post.id}>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <CardTitle>{post.title}</CardTitle>
                  <p className="text-sm text-muted-foreground">{post.excerpt}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {seoIncomplete && <Badge variant="outline">SEO incomplete</Badge>}
                  <Badge variant={post.published ? "default" : "secondary"}>{post.published ? "Published" : "Draft"}</Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span>{new Date(post.created_at).toLocaleDateString()}</span>
                {wasUpdated(post.created_at, post.updated_at) && (
                  <>
                    <span>•</span>
                    <span>Updated {new Date(post.updated_at).toLocaleDateString()}</span>
                  </>
                )}
                <span>•</span>
                <span>{readTimeFromWordCount(post.word_count)} min read</span>
                <span>•</span>
                <span>{post.slug}</span>
                {flags.length > 0 && (
                  <span className="flex items-center gap-1" aria-label="Translations">
                    {flags.map(({ locale, lang }) => (
                      <span key={locale} title={lang?.name ?? locale} aria-label={lang?.name ?? locale} role="img">
                        {lang?.flag ?? locale}
                      </span>
                    ))}
                  </span>
                )}
                <div className="ml-auto flex gap-2">
                  {post.published && (
                    <Button variant="ghost" size="sm" asChild>
                      <a
                        href={`/posts/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`View ${post.title} (opens in a new tab)`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => onEdit(post)}
                    disabled={loadingEditId !== null}
                    aria-label={`Edit ${post.title}`}
                  >
                    {loadingEditId === post.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onDelete(post.id)} aria-label={`Delete ${post.title}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
