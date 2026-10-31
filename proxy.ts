import { NextResponse, type NextRequest } from "next/server"
import { LOCALE_HEADER, localeFromPathname } from "@/lib/locale"

// The root layout owns <html> but cannot see route params, so it can't know a page is
// /ar-SA/... and must render lang="ar-SA" dir="rtl". Pass the locale through a request header.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers)
  // Always overwrite: never trust a client-supplied value.
  headers.delete(LOCALE_HEADER)
  const locale = localeFromPathname(request.nextUrl.pathname)
  if (locale) headers.set(LOCALE_HEADER, locale)

  return NextResponse.next({ request: { headers } })
}

export const config = {
  // Pages only: skip API routes, Next internals, metadata/image routes, and static files.
  matcher: ["/((?!api|_next/static|_next/image|feed.xml|sitemap.xml|robots.txt|manifest.webmanifest|.*\\.[a-zA-Z0-9]+$).*)"],
}
