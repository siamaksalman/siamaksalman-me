// Decorative "Listen" button — visual only, no audio functionality
export function ListenButton() {
  return (
    <div className="flex items-center gap-3 mb-10">
      <span className="w-9 h-9 rounded-full border border-foreground flex items-center justify-center shrink-0">
        <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" className="translate-x-0.5">
          <path d="M0 0 L10 6 L0 12 Z" />
        </svg>
      </span>
      <span className="font-mono text-xs tracking-widest uppercase text-muted-foreground">Listen</span>
    </div>
  )
}
