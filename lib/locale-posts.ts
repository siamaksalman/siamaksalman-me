import { sql } from "@/lib/db"
import { POSTS_PAGE_SIZE } from "@/lib/post-search"

export interface LocalizedPostItem {
  id: string
  title: string
  slug: string
  excerpt: string
  created_at: string
  translated: boolean
}

type PostRow = {
  id: string
  title: string
  slug: string
  excerpt: string
  created_at: string
  t_title: string | null
  t_excerpt: string | null
}

/** Published posts, newest first, with title/excerpt from `post_translations` when one exists for `locale`. */
export async function getLocalizedPostsPage(
  locale: string,
  opts: { page: number; pageSize?: number },
): Promise<{ items: LocalizedPostItem[]; total: number; page: number; totalPages: number }> {
  const pageSize = opts.pageSize ?? POSTS_PAGE_SIZE
  const countRows = await sql`SELECT COUNT(*)::int AS total FROM posts WHERE published = true`
  const total = Number(countRows[0]?.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(Math.max(1, opts.page), totalPages)
  const offset = (page - 1) * pageSize

  const rows = (await sql`
    SELECT p.id, p.title, p.slug, p.excerpt, p.created_at,
      NULLIF(pt.title, '') AS t_title, NULLIF(pt.excerpt, '') AS t_excerpt
    FROM posts p
    LEFT JOIN post_translations pt ON pt.post_id = p.id AND pt.locale_code = ${locale}
    WHERE p.published = true
    ORDER BY p.created_at DESC
    LIMIT ${pageSize} OFFSET ${offset}`) as PostRow[]

  const items = rows.map((r) => ({
    id: r.id,
    title: r.t_title ?? r.title,
    slug: r.slug,
    excerpt: r.t_excerpt ?? r.excerpt,
    created_at: r.created_at,
    translated: r.t_title !== null,
  }))
  return { items, total, page, totalPages }
}
