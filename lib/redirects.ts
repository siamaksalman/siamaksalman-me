import { SUPPORTED_LANGUAGES } from "@/lib/types"

export type RedirectInput = {
  source_path: string
  destination: string
  permanent: boolean
  enabled: boolean
}

export function normalizeSourcePath(input: string): string | null {
  if (typeof input !== "string") return null
  let p = input.trim().split("#")[0].split("?")[0].trim()
  if (!p) return null
  if (!p.startsWith("/")) p = `/${p}`
  p = p.toLowerCase()
  if (p.length > 1) p = p.replace(/\/+$/, "")
  return p || "/"
}

export function resolveLocaleAlias(pathname: string): string | null {
  const m = /^\/([^/]+)(\/.*)?$/.exec(pathname)
  if (!m) return null
  const seg = m[1].toLowerCase()
  const lang = SUPPORTED_LANGUAGES.find((l) => l.code !== "en" && l.code === seg)
  if (!lang) return null
  return `/${lang.locale}${m[2] ?? ""}`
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
  if (!source) return { ok: false, error: "Source path is required" }
  const destination = typeof r.destination === "string" ? r.destination.trim() : ""
  if (!isValidDestination(destination)) {
    return {
      ok: false,
      error: "Destination must start with a single / or be an http(s):// URL",
    }
  }
  const destNormalized = destination.startsWith("/") ? normalizeSourcePath(destination) : null
  if (destNormalized === source) {
    return { ok: false, error: "Source and destination must differ" }
  }
  if (resolveLocaleAlias(source)) {
    return { ok: false, error: "Source is already handled by a locale alias" }
  }
  return {
    ok: true,
    value: {
      source_path: source,
      destination,
      permanent: r.permanent === undefined ? true : Boolean(r.permanent),
      enabled: r.enabled === undefined ? true : Boolean(r.enabled),
    },
  }
}
