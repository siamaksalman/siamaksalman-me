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
 * Splits the text form of a tsquery ('llm' & !'har') into its parts: group 1 is a quoted
 * lexeme (embedded quotes doubled), group 2 is a run of operators between lexemes.
 */
const TSQUERY_PARTS = String.raw`'((?:[^']|'')*)'|([^']+)`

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
    // px: ws with each stem S widened to (S | word:*), where word is what the user typed.
    //     "LLM" finds "LLMs" ('llm':*) and partial words match. The typed word is the prefix,
    //     not the stem, so "harness" ('har' | 'harness':*) doesn't match "hard". Typed words
    //     under 3 letters ("AI", "go"), words with punctuation and negated terms stay exact.
    //     px matches everything ws does, so the filter only needs px; ws ranks exact matches
    //     first. A stopword-only query ("why", "how to") leaves ws empty (numnode = 0), and
    //     only then is the body substring-matched.
    // words: each typed word with its stem, from ts_debug (the parse behind ws).
    // parts: ws's text split into lexemes and operator runs, in order.
    // pg: the requested page clamped to the last page, so OFFSET never runs past the results.
    const rows = (await sql`
      WITH ws AS (SELECT websearch_to_tsquery('english', ${q}) AS ws),
      words AS (
        SELECT DISTINCT d.lexemes[1] AS stem, lower(d.token) AS word
        FROM ts_debug('english', ${q}) d
        WHERE cardinality(d.lexemes) > 0 AND char_length(d.token) >= 3 AND d.token ~ '^[[:alnum:]]+$'
      ),
      parts AS (
        SELECT r.ord, r.m[1] AS lexeme, r.m[2] AS op, lag(r.m[2]) OVER (ORDER BY r.ord) AS prev_op
        FROM ws, regexp_matches(ws.ws::text, ${TSQUERY_PARTS}, 'g') WITH ORDINALITY AS r(m, ord)
      ),
      px AS (
        SELECT COALESCE(string_agg(
          CASE
            WHEN p.lexeme IS NULL THEN p.op
            WHEN COALESCE(p.prev_op, '') LIKE '%!' THEN '''' || p.lexeme || ''''
            ELSE '(''' || p.lexeme || '''' || COALESCE((
              SELECT string_agg(' | ''' || w.word || ''':*', '' ORDER BY w.word)
              FROM words w WHERE w.stem = p.lexeme), '') || ')'
          END, '' ORDER BY p.ord), '')::tsquery AS px
        FROM parts p
      ),
      q AS (SELECT ws.ws, px.px FROM ws, px),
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
