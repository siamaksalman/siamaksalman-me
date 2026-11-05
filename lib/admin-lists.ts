import { sql } from "@/lib/db"
import type { Project } from "@/lib/types"
import {
  ADMIN_PAGE_SIZE,
  clampPage,
  likePattern,
  statusToPublished,
  type AdminListQuery,
  type AdminPage,
  type AdminPostItem,
} from "@/lib/admin-list-utils"

export async function listPostsPage(query: AdminListQuery): Promise<AdminPage<AdminPostItem>> {
  const like = likePattern(query.q)
  const published = statusToPublished(query.status)

  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM posts p
    WHERE (${published}::boolean IS NULL OR p.published = ${published}::boolean)
      AND (${like}::text IS NULL OR p.title ILIKE ${like} OR p.slug ILIKE ${like} OR p.excerpt ILIKE ${like})`
  const total = Number(countRows[0]?.total ?? 0)
  const { page, totalPages } = clampPage(query.page, total)
  if (total === 0) return { items: [], total, page, totalPages }

  const offset = (page - 1) * ADMIN_PAGE_SIZE
  const items = await sql`
    SELECT p.id, p.title, p.slug, p.excerpt, p.published, p.created_at, p.updated_at,
      p.seo_title, p.seo_description,
      (SELECT COUNT(*)::int FROM regexp_split_to_table(p.content, '\\s+') w WHERE w <> '') AS word_count,
      COALESCE((SELECT array_agg(t.locale_code ORDER BY t.locale_code)
        FROM post_translations t WHERE t.post_id = p.id), '{}') AS translation_locales
    FROM posts p
    WHERE (${published}::boolean IS NULL OR p.published = ${published}::boolean)
      AND (${like}::text IS NULL OR p.title ILIKE ${like} OR p.slug ILIKE ${like} OR p.excerpt ILIKE ${like})
    ORDER BY p.created_at DESC, p.id
    LIMIT ${ADMIN_PAGE_SIZE} OFFSET ${offset}`
  return { items: items as AdminPostItem[], total, page, totalPages }
}

export async function listProjectsPage(query: AdminListQuery): Promise<AdminPage<Project>> {
  const like = likePattern(query.q)
  const published = statusToPublished(query.status)

  const countRows = await sql`
    SELECT COUNT(*)::int AS total FROM projects
    WHERE (${published}::boolean IS NULL OR published = ${published}::boolean)
      AND (${like}::text IS NULL OR name ILIKE ${like} OR slug ILIKE ${like} OR tagline ILIKE ${like})`
  const total = Number(countRows[0]?.total ?? 0)
  const { page, totalPages } = clampPage(query.page, total)
  if (total === 0) return { items: [], total, page, totalPages }

  const offset = (page - 1) * ADMIN_PAGE_SIZE
  const items = await sql`
    SELECT * FROM projects
    WHERE (${published}::boolean IS NULL OR published = ${published}::boolean)
      AND (${like}::text IS NULL OR name ILIKE ${like} OR slug ILIKE ${like} OR tagline ILIKE ${like})
    ORDER BY sort_order ASC, created_at DESC, id
    LIMIT ${ADMIN_PAGE_SIZE} OFFSET ${offset}`
  return { items: items as Project[], total, page, totalPages }
}
