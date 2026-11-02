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

const MIN_PREFIX_LEN = 3
const MAX_PREFIX_TERMS = 8

/**
 * Builds a `to_tsquery('simple', …)` prefix query ("llm:* & orch:*") so partial words and
 * unstemmed forms still match post bodies (e.g. "LLM" finds "LLMs", which the English
 * stemmer leaves as 'llms'). Tokens are letters/digits only, so the output is always valid
 * tsquery syntax. Returns null when the query uses websearch operators (quotes, OR, -term),
 * since a plain AND of prefixes would override them.
 */
export function buildPrefixQuery(q: string): string | null {
  if (/["]/.test(q) || /(^|\s)-\S/.test(q) || /(^|\s)or(\s|$)/i.test(q)) return null
  const tokens = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((t) => t.length >= MIN_PREFIX_LEN)
  if (tokens.length === 0) return null
  return tokens
    .slice(0, MAX_PREFIX_TERMS)
    .map((t) => `${t}:*`)
    .join(" & ")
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
    // null when unusable: to_tsquery(NULL) is NULL, so that branch simply never matches.
    // Queries made only of stopwords ("why", "how to") reduce to an empty tsquery (numnode = 0);
    // only then is the body substring-matched, so real words keep word-based matching.
    const prefix = buildPrefixQuery(q)
    const countRows = await sql`
      SELECT COUNT(*)::int AS total FROM posts
      WHERE published = true AND (
        search_vector @@ websearch_to_tsquery('english', ${q})
        OR search_vector @@ to_tsquery('simple', ${prefix})
        OR title ILIKE ${like} OR excerpt ILIKE ${like}
        OR (numnode(websearch_to_tsquery('english', ${q})) = 0 AND content ILIKE ${like})
      )`
    total = Number(countRows[0]?.total ?? 0)
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    const page = Math.min(Math.max(1, opts.page), totalPages)
    const offset = (page - 1) * pageSize
    const posts = await sql`
      SELECT id, title, slug, excerpt, content, created_at, updated_at, published FROM posts
      WHERE published = true AND (
        search_vector @@ websearch_to_tsquery('english', ${q})
        OR search_vector @@ to_tsquery('simple', ${prefix})
        OR title ILIKE ${like} OR excerpt ILIKE ${like}
        OR (numnode(websearch_to_tsquery('english', ${q})) = 0 AND content ILIKE ${like})
      )
      ORDER BY ts_rank(search_vector, websearch_to_tsquery('english', ${q})) DESC,
        COALESCE(ts_rank(search_vector, to_tsquery('simple', ${prefix})), 0) DESC,
        created_at DESC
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
