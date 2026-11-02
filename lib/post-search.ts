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

/** Shorter queries would substring-match almost every post body ("a", "I"). */
const MIN_BODY_SUBSTRING_LEN = 3

/**
 * Postgres regexes (bound as parameters) that rewrite the text form of a tsquery, where each
 * lexeme is single-quoted with embedded quotes doubled ('llm' & !'har'):
 * 1. every lexeme becomes a prefix: 'llm' -> 'llm':*
 * 2. one- and two-letter lexemes stay exact, so "AI" doesn't match "aim"
 * 3. negated lexemes stay exact, so "-harness" doesn't exclude "hard"
 */
const LEXEME = String.raw`'((?:[^']|'')*)'`
const SHORT_PREFIXED = String.raw`'((?:[^']|''){1,2})':\*`
const NEGATED_PREFIXED = String.raw`!'((?:[^']|'')*)':\*`
const AS_PREFIX = String.raw`'\1':*`
const AS_EXACT = String.raw`'\1'`
const AS_NEGATED_EXACT = String.raw`!'\1'`

export type PostListItem = Pick<
  Post,
  "id" | "title" | "slug" | "excerpt" | "content" | "created_at" | "updated_at" | "published"
>

type SearchRow = PostListItem & { total: number; current_page: number }

export async function getPublishedPostsPage(opts: {
  page: number
  q: string
  pageSize?: number
}): Promise<{ posts: PostListItem[]; total: number; page: number; totalPages: number }> {
  const pageSize = opts.pageSize ?? POSTS_PAGE_SIZE
  const q = opts.q

  if (q) {
    const like = "%" + escapeLike(q) + "%"
    // ILIKE NULL is NULL, so short queries never substring-match the body.
    const bodyLike = q.length >= MIN_BODY_SUBSTRING_LEN ? like : null
    // One query, so the filter is written once and the total comes back with the page.
    //
    // ws: Postgres's own parse of the query (stemming, stopwords, quotes, OR, -term): the same
    //     normalisation search_vector is built with.
    // px: ws with its lexemes turned into prefixes, so "LLM" finds "LLMs" and partial words
    //     match. px matches everything ws does, so the filter only needs px; ws ranks exact
    //     matches first. A stopword-only query ("why", "how to") leaves ws empty
    //     (numnode = 0), and only then is the body substring-matched.
    // pg: the requested page clamped to the last page, so OFFSET never runs past the results.
    const rows = (await sql`
      WITH q AS (
        SELECT ws, regexp_replace(regexp_replace(regexp_replace(ws::text,
          ${LEXEME}, ${AS_PREFIX}, 'g'),
          ${SHORT_PREFIXED}, ${AS_EXACT}, 'g'),
          ${NEGATED_PREFIXED}, ${AS_NEGATED_EXACT}, 'g')::tsquery AS px
        FROM websearch_to_tsquery('english', ${q}) AS ws
      ),
      m AS (
        SELECT p.id, p.title, p.slug, p.excerpt, p.content, p.created_at, p.updated_at, p.published,
          ts_rank(p.search_vector, q.ws) AS rank_exact, ts_rank(p.search_vector, q.px) AS rank_prefix
        FROM posts p, q
        WHERE p.published = true AND (
          p.search_vector @@ q.px
          OR p.title ILIKE ${like} OR p.excerpt ILIKE ${like}
          OR (numnode(q.ws) = 0 AND p.content ILIKE ${bodyLike})
        )
      ),
      t AS (SELECT COUNT(*)::int AS total FROM m),
      pg AS (
        SELECT LEAST(GREATEST(${opts.page}::int, 1), GREATEST(1, CEIL(total / ${pageSize}::numeric)::int)) AS page
        FROM t
      )
      SELECT m.id, m.title, m.slug, m.excerpt, m.content, m.created_at, m.updated_at, m.published,
        t.total, pg.page AS current_page
      FROM m, t, pg
      ORDER BY m.rank_exact DESC, m.rank_prefix DESC, m.created_at DESC
      LIMIT ${pageSize} OFFSET (SELECT (page - 1) * ${pageSize}::int FROM pg)`) as SearchRow[]
    // Because the page is clamped, any match puts at least one row on it. No rows means no matches.
    const total = Number(rows[0]?.total ?? 0)
    const page = Number(rows[0]?.current_page ?? 1)
    const totalPages = Math.max(1, Math.ceil(total / pageSize))
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const posts = rows.map(({ total: _total, current_page: _page, ...post }) => post)
    return { posts, total, page, totalPages }
  }

  const countRows = await sql`SELECT COUNT(*)::int AS total FROM posts WHERE published = true`
  const total = Number(countRows[0]?.total ?? 0)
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
