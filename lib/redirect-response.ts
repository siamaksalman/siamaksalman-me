import { normalizeSourcePath, resolveLocaleAlias } from "@/lib/redirects"

type Target = { destination: string; permanent: boolean }
export type RedirectResult = { location: string; status: 307 | 308 }

// Merge the request's query into the destination. The destination's own params win: request
// params are appended only when the destination doesn't already define that key.
function withQuery(destination: string, search: string): string {
  if (!search || search === "?") return destination
  const hashAt = destination.indexOf("#")
  const hash = hashAt === -1 ? "" : destination.slice(hashAt)
  const base = hashAt === -1 ? destination : destination.slice(0, hashAt)
  const qAt = base.indexOf("?")
  const path = qAt === -1 ? base : base.slice(0, qAt)
  const params = new URLSearchParams(qAt === -1 ? "" : base.slice(qAt + 1))
  for (const [k, v] of new URLSearchParams(search)) {
    if (!params.has(k)) params.append(k, v)
  }
  const qs = params.toString()
  return `${path}${qs ? `?${qs}` : ""}${hash}`
}

// Single hop only: locale aliases first (no DB access), then the DB map. Fails open (null)
// if the lookup throws so a database outage never breaks page rendering.
export async function resolveRedirect(
  pathname: string,
  search: string,
  lookup: () => Promise<Map<string, Target>>,
): Promise<RedirectResult | null> {
  const alias = resolveLocaleAlias(pathname)
  if (alias) return { location: `${alias}${search}`, status: 308 }

  let decoded = pathname
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    // malformed escape: match on the raw pathname
  }
  const key = normalizeSourcePath(decoded)
  if (!key) return null
  let map: Map<string, Target>
  try {
    map = await lookup()
  } catch {
    return null
  }
  const hit = map.get(key)
  if (!hit) return null
  return { location: withQuery(hit.destination, search), status: hit.permanent ? 308 : 307 }
}
