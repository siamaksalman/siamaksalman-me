import ReactMarkdown from "react-markdown"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Languages } from "lucide-react"
import type { Post, PostTranslation } from "@/lib/types"

interface TranslatedPostContentProps {
  post: Post
  // null = render English; defined = render translated content
  translation: PostTranslation | null
}

// Server component — no "use client", no useEffect, no client-side fetch.
// Translations are fetched server-side by the parent page and passed as props,
// making translated content crawlable by search engines.
export function TranslatedPostContent({ post, translation }: TranslatedPostContentProps) {
  const displayTitle = translation?.title || post.title
  const displayContent = translation?.content || post.content
  const displayDate = translation?.created_at || post.created_at
  const isTranslated = translation !== null

  return (
    <article>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-4xl text-balance">{displayTitle}</CardTitle>
            {isTranslated && (
              <Badge variant="default" className="shrink-0 gap-1">
                <Languages className="h-3 w-3" />
                Translated
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-4">
            Published on {new Date(displayDate).toLocaleDateString()}
          </p>
        </CardHeader>
        <CardContent>
          {!isTranslated && (
            <Alert className="mb-6">
              <Languages className="h-4 w-4" />
              <AlertDescription>
                Translation not available for this language. Showing original content.
              </AlertDescription>
            </Alert>
          )}
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <ReactMarkdown>{displayContent}</ReactMarkdown>
          </div>
        </CardContent>
      </Card>
    </article>
  )
}
