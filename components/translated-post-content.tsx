import ReactMarkdown from "react-markdown"
import type { Post, PostTranslation } from "@/lib/types"
import { ListenButton } from "@/components/audio-player"
import { ShareButtons } from "@/components/share-buttons"

interface TranslatedPostContentProps {
  post: Post
  translation: PostTranslation | null
  url: string
}

function readTime(content: string) {
  return Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 200))
}

export function TranslatedPostContent({ post, translation, url }: TranslatedPostContentProps) {
  const displayTitle = translation?.title || post.title
  const displayContent = translation?.content || post.content
  const displayDate = translation?.created_at || post.created_at
  const isTranslated = translation !== null

  const formattedDate = new Date(displayDate).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })

  const mins = readTime(displayContent)

  return (
    <article className="animate-fade-up">
      <ListenButton content={displayContent} />

      <h1 className="font-serif text-3xl md:text-4xl lg:text-[2.6rem] font-normal leading-[1.15] tracking-tight text-balance mb-4">
        {displayTitle}
      </h1>

      <div className="flex items-center gap-2 mb-8 flex-wrap">
        <time className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
          {formattedDate}
        </time>
        <span className="text-muted-foreground/40">·</span>
        <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
          {mins} min read
        </span>
        {isTranslated && (
          <>
            <span className="text-muted-foreground/40">·</span>
            <span className="font-mono text-[9px] tracking-widest uppercase text-gold border border-gold/30 px-1.5 py-0.5">
              Translated
            </span>
          </>
        )}
      </div>

      <div className="editorial-prose">
        <div className="prose prose-neutral dark:prose-invert max-w-none
          prose-headings:font-serif prose-headings:font-normal prose-headings:tracking-tight
          prose-h1:text-3xl prose-h2:text-2xl prose-h3:text-xl
          prose-p:text-[0.95rem] prose-p:leading-[1.85]
          prose-a:text-gold prose-a:no-underline hover:prose-a:underline
          prose-blockquote:border-l-gold prose-blockquote:font-serif prose-blockquote:italic
          prose-code:font-mono prose-code:text-xs prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5
          prose-pre:bg-muted prose-pre:border prose-pre:border-border
          prose-hr:border-border">
          <ReactMarkdown>{displayContent}</ReactMarkdown>
        </div>
      </div>

      <ShareButtons url={url} title={displayTitle} />
    </article>
  )
}
