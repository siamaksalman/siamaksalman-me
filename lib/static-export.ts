/**
 * Static-export feature flag (GitHub Pages builds).
 *
 * Normal dev/production behavior is untouched unless STATIC_EXPORT=1 is set in the
 * environment. With it, pages must be prerenderable at build time: no dynamic server
 * access (headers, cookies, redirects) and no server-only route segments.
 *
 * Route segment configs (`export const dynamic = ...`) must be string literals — Next
 * statically parses them — so the export script rewrites those during staging
 * (scripts/static-export.mjs). This flag only drives runtime conditional rendering
 * (e.g. hiding server-dependent forms from exported HTML).
 */
export function isStaticExportEnabled(): boolean {
  return process.env.STATIC_EXPORT === "1"
}
