import { NextResponse, type NextRequest } from "next/server"
import { LOCALE_HEADER, localeFromPathname } from "@/lib/locale"
import { resolveRedirect } from "@/lib/redirect-response"
import { getEnabledRedirectMap } from "@/lib/redirects-db"

// The root layout owns <html> but cannot see route params, so it can't know a page is
// /ar-SA/... and must render lang="ar-SA" dir="rtl". Pass the locale through a request header.
export async function proxy(request: NextRequest) {
  const redirect = await resolveRedirect(request.nextUrl.pathname, request.nextUrl.search, getEnabledRedirectMap)
  if (redirect) return NextResponse.redirect(new URL(redirect.location, request.url), redirect.status)

  const headers = new Headers(request.headers)
  // Always overwrite: never trust a client-supplied value.
  headers.delete(LOCALE_HEADER)
  const locale = localeFromPathname(request.nextUrl.pathname)
  if (locale) headers.set(LOCALE_HEADER, locale)

  return NextResponse.next({ request: { headers } })
}

export const config = {
  // Keep in sync with isRedirectableSource in lib/redirects.ts: anything excluded here cannot be redirected.
  // Pages only: skip API routes, Next internals, metadata/image routes, and static files.
  matcher: ["/((?!api|_next/static|_next/image|feed.xml|sitemap.xml|robots.txt|manifest.webmanifest|.*\\.[a-zA-Z0-9]+$).*)"],
}
