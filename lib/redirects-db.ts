import { sql } from "@/lib/db"
import type { RedirectInput } from "@/lib/redirects"

export type RedirectRow = RedirectInput & {
  id: string
  created_at: string
  updated_at: string
}

type RedirectTarget = { destination: string; permanent: boolean }

const CACHE_TTL_MS = 30_000
let cache: { map: Map<string, RedirectTarget>; expires: number } | null = null

function clearCache() {
  cache = null
}

export async function listRedirects(): Promise<RedirectRow[]> {
  return (await sql`
    SELECT id, source_path, destination, permanent, enabled, created_at, updated_at
    FROM redirects ORDER BY created_at DESC
  `) as RedirectRow[]
}

export async function createRedirect(v: RedirectInput): Promise<RedirectRow> {
  const [row] = await sql`
    INSERT INTO redirects (source_path, destination, permanent, enabled)
    VALUES (${v.source_path}, ${v.destination}, ${v.permanent}, ${v.enabled})
    RETURNING id, source_path, destination, permanent, enabled, created_at, updated_at
  `
  clearCache()
  return row as RedirectRow
}

export async function updateRedirect(id: string, v: RedirectInput): Promise<RedirectRow | null> {
  const [row] = await sql`
    UPDATE redirects
    SET source_path = ${v.source_path}, destination = ${v.destination},
        permanent = ${v.permanent}, enabled = ${v.enabled}, updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, source_path, destination, permanent, enabled, created_at, updated_at
  `
  clearCache()
  return (row as RedirectRow) ?? null
}

export async function deleteRedirect(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM redirects WHERE id = ${id} RETURNING id`
  clearCache()
  return rows.length > 0
}

export async function getEnabledRedirectMap(): Promise<Map<string, RedirectTarget>> {
  const now = Date.now()
  if (cache && cache.expires > now) return cache.map
  const rows = (await sql`
    SELECT source_path, destination, permanent FROM redirects WHERE enabled = true
  `) as Pick<RedirectRow, "source_path" | "destination" | "permanent">[]
  const map = new Map<string, RedirectTarget>()
  for (const r of rows) map.set(r.source_path, { destination: r.destination, permanent: r.permanent })
  cache = { map, expires: now + CACHE_TTL_MS }
  return map
}
