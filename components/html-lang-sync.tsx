"use client"

import { usePathname } from "next/navigation"
import { useEffect } from "react"
import { htmlLangAttributes, localeFromPathname } from "@/lib/locale"

// The server sets <html lang/dir> on full page loads (see proxy.ts). The root layout does not
// re-render on client-side navigation, so keep the attributes in sync when the locale changes.
export function HtmlLangSync() {
  const pathname = usePathname()

  useEffect(() => {
    const { lang, dir } = htmlLangAttributes(localeFromPathname(pathname ?? "/"))
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [pathname])

  return null
}
