export function PostSearchForm({ q, lang }: { q: string; lang: string }) {
  return (
    <form method="get" action="/#posts" role="search" className="flex items-end gap-4 max-w-sm mb-10">
      <input
        type="search"
        name="q"
        defaultValue={q}
        maxLength={200}
        placeholder="search articles"
        aria-label="Search articles"
        className="flex-1 border-b border-border bg-transparent font-mono text-sm py-2 outline-none placeholder:text-muted-foreground/40 focus:border-foreground transition-colors"
      />
      {lang && lang !== "en" && <input type="hidden" name="lang" value={lang} />}
      <button
        type="submit"
        className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-5 py-2 hover:bg-foreground hover:text-background transition-colors shrink-0"
      >
        Search
      </button>
    </form>
  )
}
