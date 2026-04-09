import ReactMarkdown from "react-markdown"
import type { Post, PostTranslation } from "@/lib/types"

interface TranslatedPostContentProps {
  post: Post
  translation: PostTranslation | null
}

export function TranslatedPostContent({ post, translation }: TranslatedPostContentProps) {
  const displayTitle = translation?.title || post.title
  const displayContent = translation?.content || post.content
  const displayDate = translation?.created_at || post.created_at
  const isTranslated = translation !== null

  const formattedDate = new Date(displayDate).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  })

  return (
    <article className="animate-fade-up">
      <header className="mb-12">
        <h1 className="font-serif text-3xl md:text-4xl lg:text-[2.75rem] font-normal leading-[1.15] tracking-tight text-balance mb-6">
          {displayTitle}
        </h1>

        <div className="flex items-center gap-3 flex-wrap text-muted-foreground">
          <time className="font-mono text-[10px] tracking-widest uppercase">{formattedDate}</time>
          <span className="text-border">·</span>
          <span className="font-mono text-[10px] tracking-widest uppercase">Siamak Salman</span>
          {isTranslated && (
            <>
              <span className="text-border">·</span>
              <span className="font-mono text-[9px] tracking-widest uppercase text-gold border border-gold/30 px-1.5 py-0.5">
                Translated
              </span>
            </>
          )}
        </div>

        <div className="mt-8 h-px bg-border" />
      </header>

      <div className="editorial-prose">
        <div className="prose prose-neutral dark:prose-invert max-w-none
          prose-headings:font-serif prose-headings:tracking-tight prose-headings:font-normal
          prose-h1:text-3xl prose-h2:text-2xl prose-h3:text-xl
          prose-p:leading-[1.85]
          prose-a:text-gold prose-a:no-underline hover:prose-a:underline
          prose-blockquote:border-l-gold prose-blockquote:font-serif prose-blockquote:italic prose-blockquote:text-lg
          prose-code:font-mono prose-code:text-xs prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5
          prose-pre:bg-muted prose-pre:border prose-pre:border-border
          prose-hr:border-border">
          <ReactMarkdown>{displayContent}</ReactMarkdown>
        </div>
      </div>

      <footer className="mt-16 pt-8 border-t border-border">
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/40">
          {formattedDate}
        </p>
      </footer>
    </article>
  )
}
