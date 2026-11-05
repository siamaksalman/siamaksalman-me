import { escapeLike } from "@/lib/post-search"

export const ADMIN_PAGE_SIZE = 10
const MAX_Q = 200

export type AdminStatus = "all" | "published" | "draft"
export type AdminListQuery = { page: number; q: string; status: AdminStatus }

export interface AdminPostItem {
  id: string
  title: string
  slug: string
  excerpt: string
  published: boolean
  created_at: string
  updated_at: string
  seo_title: string | null
  seo_description: string | null
  word_count: number
  translation_locales: string[]
}

export interface AdminPage<T> {
  items: T[]
  total: number
  page: number
  totalPages: number
}

/**
 * Parses list params from a request URL. Returns null when none of page/q/status are present
 * (legacy plain-array mode), `{ error }` for an invalid status, otherwise the normalised query.
 */
export function parseAdminListQuery(sp: URLSearchParams): AdminListQuery | { error: string } | null {
  if (!sp.has("page") && !sp.has("q") && !sp.has("status")) return null
  const status = sp.get("status") ?? "all"
  if (status !== "all" && status !== "published" && status !== "draft") return { error: "Invalid status" }
  const rawPage = sp.get("page")
  const page = rawPage !== null && /^\d+$/.test(rawPage) ? Number(rawPage) : 1
  const q = (sp.get("q") ?? "").trim().slice(0, MAX_Q)
  return { page: page >= 1 ? page : 1, q, status }
}

/** True when updated_at is more than a minute after created_at. */
export function wasUpdated(createdAt: string, updatedAt: string): boolean {
  const diff = Math.abs(new Date(updatedAt).getTime() - new Date(createdAt).getTime())
  return Number.isFinite(diff) && diff > 60_000
}

export function likePattern(q: string): string | null {
  return q ? "%" + escapeLike(q) + "%" : null
}

export function statusToPublished(status: AdminStatus): boolean | null {
  return status === "all" ? null : status === "published"
}

export function clampPage(requested: number, total: number, pageSize = ADMIN_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  return { page: Math.min(Math.max(1, requested), totalPages), totalPages }
}
