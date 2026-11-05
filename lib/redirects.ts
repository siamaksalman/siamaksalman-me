import { getSiteUrl } from "@/lib/site"

export type RedirectInput = {
  source_path: string
  destination: string
  permanent: boolean
  enabled: boolean
  match_prefix: boolean
}

function stripWww(host: string): string {
  return host.toLowerCase().replace(/^www\./, "")
}

function siteHost(): string | null {
  try {
    return stripWww(new URL(getSiteUrl()).host)
  } catch {
    return null
  }
}

/** Parses an http(s) URL; returns it only when its host is this site (www. variant included). */
function parseSameSiteUrl(input: string): URL | null {
  if (!/^https?:\/\//i.test(input)) return null
  try {
    const url = new URL(input)
    const host = siteHost()
    return host && stripWww(url.host) === host ? url : null
  } catch {
    return null
  }
}

export function normalizeSourcePath(input: string): string | null {
  if (typeof input !== "string") return null
  let p = input.trim()
  if (p.startsWith("//")) return null
  if (/^[a-z][a-z0-9+.-]*:/i.test(p)) {
    const url = parseSameSiteUrl(p)
    if (!url) return null
    p = url.pathname
  }
  p = p.split("#")[0].split("?")[0].trim()
  if (!p) return null
  if (!p.startsWith("/")) p = `/${p}`
  p = p.toLowerCase()
  if (p.length > 1) p = p.replace(/\/+$/, "")
  return p || "/"
}

const EXCLUDED_PREFIXES = ["/api", "/_next/static", "/_next/image"]
const EXCLUDED_FILES = ["/feed.xml", "/sitemap.xml", "/robots.txt", "/manifest.webmanifest"]
const RESERVED_ROOTS = ["/admin", "/login", "/recover"]

// Must stay in sync with the matcher in proxy.ts: paths the proxy never sees can't be redirected.
export function isRedirectableSource(path: string): { ok: true } | { ok: false; error: string } {
  const p = path.toLowerCase()
  if (EXCLUDED_PREFIXES.some((x) => p.startsWith(x)) || EXCLUDED_FILES.includes(p)) {
    return { ok: false, error: "This path is handled before redirects run (API, Next.js internals and metadata files) and cannot be redirected" }
  }
  if (/\.[a-z0-9]+$/.test(p)) {
    return { ok: false, error: "Paths with a file extension are handled before redirects run and cannot be redirected" }
  }
  if (RESERVED_ROOTS.some((r) => p === r || p.startsWith(`${r}/`))) {
    return { ok: false, error: "Admin, login and recover paths cannot be redirected" }
  }
  return { ok: true }
}

function isValidDestination(dest: string): boolean {
  if (!dest) return false
  if (/[\\\u0000-\u001f\u007f]/.test(dest)) return false
  if (dest.startsWith("/")) return !dest.startsWith("//")
  return /^https?:\/\/\S+$/i.test(dest)
}

export function validateRedirectInput(
  raw: unknown,
): { ok: true; value: RedirectInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Invalid input" }
  const r = raw as Record<string, unknown>
  const source = typeof r.source_path === "string" ? normalizeSourcePath(r.source_path) : null
  if (!source) return { ok: false, error: "Source must be a path on this site (e.g. /old-post)" }
  const redirectable = isRedirectableSource(source)
  if (!redirectable.ok) return redirectable
  let destination = typeof r.destination === "string" ? r.destination.trim() : ""
  const sameSite = parseSameSiteUrl(destination)
  if (sameSite) destination = `${sameSite.pathname}${sameSite.search}${sameSite.hash}`
  if (!isValidDestination(destination)) {
    return {
      ok: false,
      error: "Destination must start with a single / or be an http(s):// URL",
    }
  }
  const matchPrefix = r.match_prefix === undefined ? false : Boolean(r.match_prefix)
  const destNormalized = destination.startsWith("/") ? normalizeSourcePath(destination) : null
  if (destNormalized === source) {
    return { ok: false, error: "Source and destination must differ" }
  }
  if (matchPrefix) {
    if (source === "/") return { ok: false, error: "The root path cannot be redirected with subpaths" }
    if (!destination.startsWith("/")) {
      return { ok: false, error: "A redirect that includes subpaths needs a destination path starting with / (not a full URL)" }
    }
    if (/[?#]/.test(destination)) {
      return { ok: false, error: "A redirect that includes subpaths cannot have a query string or fragment in its destination" }
    }
    destination = destination.replace(/\/+$/, "") || "/"
    const destKey = normalizeSourcePath(destination)
    if (destKey && (destKey === source || destKey.startsWith(`${source}/`))) {
      return { ok: false, error: "The destination is inside the source path, which would redirect forever" }
    }
  }
  return {
    ok: true,
    value: {
      source_path: source,
      destination,
      permanent: r.permanent === undefined ? true : Boolean(r.permanent),
      enabled: r.enabled === undefined ? true : Boolean(r.enabled),
      match_prefix: matchPrefix,
    },
  }
}
