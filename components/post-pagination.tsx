import Link from "next/link"
import { buildListHref } from "@/lib/list-url"

const linkClass =
  "font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"

export function PostPagination({
  page,
  totalPages,
  q,
  lang,
}: {
  page: number
  totalPages: number
  q: string
  lang: string
}) {
  if (totalPages <= 1) return null
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-4 pt-8">
      {page > 1 ? (
        <Link href={buildListHref({ page: page - 1, q, lang })} rel="prev" className={linkClass}>
          ← Newer
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
      <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
        Page {page} of {totalPages}
      </span>
      {page < totalPages ? (
        <Link href={buildListHref({ page: page + 1, q, lang })} rel="next" className={linkClass}>
          Older →
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  )
}
