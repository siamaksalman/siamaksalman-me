"use client"

import { useState } from "react"

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
    } catch {
      // fallback: do nothing silently
    }
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="flex flex-col items-center gap-3 mt-16 pt-12 border-t border-border">
      <button
        onClick={copy}
        aria-label="Copy link"
        className="w-12 h-12 rounded-full border border-foreground flex items-center justify-center hover:bg-foreground hover:text-background transition-colors"
      >
        {copied ? (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M2 7 L5.5 10.5 L12 3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M9 2H12V5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M12 2L7 7" strokeLinecap="round" />
            <path d="M6 3H3C2.4 3 2 3.4 2 4V11C2 11.6 2.4 12 3 12H10C10.6 12 11 11.6 11 11V8" strokeLinecap="round" />
          </svg>
        )}
      </button>

      <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
        {copied ? "Copied!" : "Share"}
      </p>

      <div className="flex items-center gap-5">
        <a
          href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-serif text-sm text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Share on X"
        >
          𝕏
        </a>
        <a
          href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-sm text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Share on Facebook"
        >
          f
        </a>
        <a
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Share on LinkedIn"
        >
          in
        </a>
      </div>
    </div>
  )
}
