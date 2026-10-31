import { sql } from "@/lib/db"
import type { Post } from "@/lib/types"

export const POSTS_PAGE_SIZE = 10
const MAX_Q = 200

type Param = string | string[] | undefined

const first = (v: Param) => (Array.isArray(v) ? v[0] : v)

export function parseListParams(sp: { page?: Param; q?: Param }): { page: number; q: string } {
  const rawPage = first(sp.page)
  const page = rawPage !== undefined && /^\d+$/.test(rawPage) ? Number(rawPage) : 1
  const q = (first(sp.q) ?? "").trim().slice(0, MAX_Q)
  return { page: page >= 1 ? page : 1, q }
}

export function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => "\\" + c)
}

export type PostListItem = Pick<
  Post,
  "id" | "title" | "slug" | "excerpt" | "content" | "created_at" | "updated_at" | "published"
>

export async function getPublishedPostsPage(opts: {
  page: number
  q: string
  pageSize?: number
}): Promise<{ posts: PostListItem[]; total: number; page: number; totalPages: number }> {
  const pageSize = opts.pageSize ?? POSTS_PAGE_SIZE
  const q = opts.q

  let total: number
  if (q) {
    const like = "%" + escapeLike(q) + "%"
    const countRows = await sql`
      SELECT COUNT(*)::int AS total FROM posts
      WHERE published = true AND (
        search_vector @@ websearch_to_tsquery('english', ${q})
        OR title ILIKE ${like} OR excerpt ILIKE ${like}
      )`
    total = Number(countRows[0]?.total ?? 0)
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(Math.max(1, opts.page), totalPages)
    const offset = (page - 1) * pageSize
    const posts = await sql`
      SELECT id, title, slug, excerpt, content, created_at, updated_at, published FROM posts
      WHERE published = true AND (
        search_vector @@ websearch_to_tsquery('english', ${q})
        OR title ILIKE ${like} OR excerpt ILIKE ${like}
      )
      ORDER BY ts_rank(search_vector, websearch_to_tsquery('english', ${q})) DESC, created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}`
    return { posts: posts as PostListItem[], total, page, totalPages }
  }

  const countRows = await sql`SELECT COUNT(*)::int AS total FROM posts WHERE published = true`
  total = Number(countRows[0]?.total ?? 0)
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const page = Math.min(Math.max(1, opts.page), totalPages)
  const offset = (page - 1) * pageSize
  const posts = await sql`
    SELECT id, title, slug, excerpt, content, created_at, updated_at, published FROM posts
    WHERE published = true
    ORDER BY created_at DESC
    LIMIT ${pageSize} OFFSET ${offset}`
  return { posts: posts as PostListItem[], total, page, totalPages }
}
