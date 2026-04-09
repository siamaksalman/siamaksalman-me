import ReactMarkdown from "react-markdown"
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

  const formattedDate = new Date(displayDate).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  })

  return (
    <article className="animate-fade-up">
      {/* ── Article header ── */}
      <header className="mb-10">
        <h1 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold leading-[1.08] tracking-tight text-balance mb-6">
          {displayTitle}
        </h1>

        {/* Meta row */}
        <div className="flex items-center gap-4 flex-wrap">
          <div className="h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent max-w-16" />
          <time className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
            {formattedDate}
          </time>
          <span className="font-mono text-[10px] text-muted-foreground/40">·</span>
          <span className="font-mono text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
            Siamak Salman
          </span>
          {isTranslated && (
            <>
              <span className="font-mono text-[10px] text-muted-foreground/40">·</span>
              <span className="flex items-center gap-1 font-mono text-[9px] tracking-widest uppercase text-gold/70 border border-gold/30 px-1.5 py-0.5">
                <Languages className="h-2.5 w-2.5" />
                Translated
              </span>
            </>
          )}
        </div>

        {/* Decorative rule */}
        <div className="mt-6 h-px bg-gradient-to-r from-gold/60 via-gold/20 to-transparent" />
      </header>

      {/* ── Prose body ── */}
      <div className="editorial-prose">
        <div className="prose prose-neutral dark:prose-invert max-w-none
          prose-headings:font-serif prose-headings:tracking-tight
          prose-h1:text-4xl prose-h2:text-3xl prose-h3:text-2xl
          prose-p:font-mono prose-p:text-sm prose-p:leading-[1.9]
          prose-a:text-gold prose-a:no-underline hover:prose-a:underline
          prose-blockquote:border-l-gold prose-blockquote:font-serif prose-blockquote:italic prose-blockquote:text-lg
          prose-code:font-mono prose-code:text-xs prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5
          prose-pre:bg-muted prose-pre:border prose-pre:border-border
          prose-img:border prose-img:border-border
          prose-hr:border-border/50">
          <ReactMarkdown>{displayContent}</ReactMarkdown>
        </div>
      </div>

      {/* ── Article footer ── */}
      <footer className="mt-16 pt-8 border-t border-border/40">
        <div className="flex items-center gap-4">
          <span className="font-serif text-lg font-black italic text-gold">SB</span>
          <div className="h-px flex-1 bg-border/40" />
          <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/50">
            {formattedDate}
          </span>
        </div>
      </footer>
    </article>
  )
}
