import { normalizeSourcePath } from "@/lib/redirects"

type Target = { destination: string; permanent: boolean; match_prefix: boolean }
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

// Remainder of the request path below the matched prefix (original case). Raw (still
// percent-encoded) segments are reused only when each one decodes to the matching decoded segment
// and none hides an encoded slash/backslash; otherwise the decoded segments are re-encoded. Empty
// segments are dropped so it can never start a protocol-relative URL. Returns null if any segment
// decodes to a backslash, control character or dot segment.
function remainderBelow(prefixSegments: number, pathname: string, decoded: string): string | null {
  const split = (p: string) => p.replace(/\/+$/, "").split("/")
  const raw = split(pathname)
  const dec = split(decoded)
  const rest = dec.slice(prefixSegments + 1).filter(Boolean)
  if (rest.some((seg) => /[\\\u0000-\u001f\u007f]/.test(seg) || seg === "." || seg === "..")) return null
  const aligned =
    raw.length === dec.length &&
    raw.every((seg, i) => {
      if (/%2f|%5c/i.test(seg)) return false
      try {
        return decodeURIComponent(seg) === dec[i]
      } catch {
        return false
      }
    })
  const out = aligned ? raw.slice(prefixSegments + 1).filter(Boolean) : rest.map(encodeURIComponent)
  return out.length ? `/${out.join("/")}` : ""
}

// Single hop only: the exact row wins, otherwise the longest matching prefix row. Fails open
// (null) if the lookup throws so a database outage never breaks page rendering.
export async function resolveRedirect(
  pathname: string,
  search: string,
  lookup: () => Promise<Map<string, Target>>,
): Promise<RedirectResult | null> {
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
  const exact = map.get(key)
  if (exact) return build(exact.destination, search, exact.permanent)
  const segments = key.split("/").slice(1)
  for (let n = segments.length - 1; n >= 1; n--) {
    const hit = map.get(`/${segments.slice(0, n).join("/")}`)
    if (!hit?.match_prefix) continue
    const base = hit.destination.replace(/\/+$/, "")
    const remainder = remainderBelow(n, pathname, decoded)
    if (remainder === null) return null
    const target = `${base}${remainder}` || "/"
    if (/^\/[/\\]/.test(target)) return null
    return build(target, search, hit.permanent)
  }
  return null
}

function build(destination: string, search: string, permanent: boolean): RedirectResult {
  return { location: withQuery(destination, search), status: permanent ? 308 : 307 }
}
