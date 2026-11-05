import { sql } from "@/lib/db"
import { normalizeSourcePath, type RedirectInput } from "@/lib/redirects"

export type RedirectRow = RedirectInput & {
  id: string
  created_at: string
  updated_at: string
}

type RedirectTarget = { destination: string; permanent: boolean; match_prefix: boolean }

const CACHE_TTL_MS = 30_000
let cache: { map: Map<string, RedirectTarget>; expires: number } | null = null

function clearCache() {
  cache = null
}

export async function listRedirects(): Promise<RedirectRow[]> {
  return (await sql`
    SELECT id, source_path, destination, permanent, enabled, match_prefix, created_at, updated_at
    FROM redirects ORDER BY created_at DESC
  `) as RedirectRow[]
}

export async function createRedirect(v: RedirectInput): Promise<RedirectRow> {
  const [row] = await sql`
    INSERT INTO redirects (source_path, destination, permanent, enabled, match_prefix)
    VALUES (${v.source_path}, ${v.destination}, ${v.permanent}, ${v.enabled}, ${v.match_prefix})
    RETURNING id, source_path, destination, permanent, enabled, match_prefix, created_at, updated_at
  `
  clearCache()
  return row as RedirectRow
}

export async function updateRedirect(id: string, v: RedirectInput): Promise<RedirectRow | null> {
  const [row] = await sql`
    UPDATE redirects
    SET source_path = ${v.source_path}, destination = ${v.destination},
        permanent = ${v.permanent}, enabled = ${v.enabled},
        match_prefix = ${v.match_prefix}, updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, source_path, destination, permanent, enabled, match_prefix, created_at, updated_at
  `
  clearCache()
  return (row as RedirectRow) ?? null
}

export async function deleteRedirect(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM redirects WHERE id = ${id} RETURNING id`
  clearCache()
  return rows.length > 0
}

const QUERY_TIMEOUT_MS = 1000
let lastGood: Map<string, RedirectTarget> | null = null

async function loadEnabledMap(): Promise<Map<string, RedirectTarget>> {
  const rows = (await sql`
    SELECT source_path, destination, permanent, match_prefix FROM redirects WHERE enabled = true
  `) as (Pick<RedirectRow, "source_path" | "destination" | "permanent"> & { match_prefix?: boolean })[]
  const map = new Map<string, RedirectTarget>()
  for (const r of rows) {
    map.set(r.source_path, {
      destination: r.destination,
      permanent: r.permanent,
      match_prefix: r.match_prefix === true,
    })
  }
  return map
}

// Never throws. On failure or timeout the last good map (else empty) is cached for the TTL so a
// missing table or slow database costs at most one failing round trip (and one log) per window.
export async function getEnabledRedirectMap(): Promise<Map<string, RedirectTarget>> {
  const now = Date.now()
  if (cache && cache.expires > now) return cache.map
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("redirects query timed out")), QUERY_TIMEOUT_MS)
    })
    const map = await Promise.race([loadEnabledMap(), timeout])
    cache = { map, expires: Date.now() + CACHE_TTL_MS }
    lastGood = map
    return map
  } catch (error) {
    console.error("Failed to load redirects; serving fallback for the cache window:", error)
    const map = lastGood ?? new Map<string, RedirectTarget>()
    cache = { map, expires: Date.now() + CACHE_TTL_MS }
    return map
  } finally {
    clearTimeout(timer)
  }
}

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`)

/**
 * Returns an error message if saving (source -> destinationPath) would create a redirect chain or
 * loop: the destination is covered by another enabled redirect (an exact source, or at/below a
 * prefix row's source), or the source is another redirect's destination. When the candidate is a
 * prefix row (matchPrefix), any enabled destination at/below its source is a conflict too, since
 * that traffic would be redirected a second time. Disabled rows and the row being edited are
 * ignored. All comparisons use normalized lowercase paths.
 */
export async function findRedirectConflict(
  source: string,
  destinationPath: string | null,
  excludeId?: string,
  matchPrefix = false,
): Promise<string | null> {
  const rows = (await sql`
    SELECT id, source_path, destination, enabled, match_prefix FROM redirects
  `) as (Pick<RedirectRow, "id" | "source_path" | "destination" | "enabled"> & { match_prefix?: boolean })[]
  for (const r of rows) {
    if (!r.enabled || (excludeId !== undefined && String(r.id) === excludeId)) continue
    if (destinationPath) {
      const covers = r.source_path === destinationPath || (r.match_prefix === true && under(destinationPath, r.source_path))
      if (covers) {
        const final = r.destination.startsWith("/")
          ? `${r.match_prefix === true ? r.destination.replace(/\/+$/, "") : r.destination}${
              r.match_prefix === true ? destinationPath.slice(r.source_path.length) : ""
            }` || "/"
          : r.destination
        return `Destination ${destinationPath} is already redirected to ${final} - use that as the destination to avoid a chain`
      }
    }
    const destKey = r.destination.startsWith("/") ? normalizeSourcePath(r.destination) : null
    if (destKey === source) {
      return `Another redirect already points to ${source}; redirecting it would create a chain`
    }
    if (matchPrefix && destKey && under(destKey, source)) {
      return `Another redirect already points to ${r.destination}, which is inside ${source}; including subpaths would redirect it a second time`
    }
  }
  return null
}
