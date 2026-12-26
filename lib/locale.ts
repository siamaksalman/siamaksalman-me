import { SUPPORTED_LANGUAGES } from "@/lib/types"

/** Request header the proxy uses to tell the root layout which locale a page renders in. */
export const LOCALE_HEADER = "x-site-locale"

const RTL_LANGUAGES = new Set(["ar", "he", "fa", "ur"])

const TRANSLATED_LOCALES: ReadonlySet<string> = new Set(
  SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((l) => l.locale),
)

/** Returns the translated locale a pathname belongs to (e.g. "/ar-SA/posts/x" → "ar-SA"), or null. */
export function localeFromPathname(pathname: string): string | null {
  const first = pathname.split("/")[1]
  return first && TRANSLATED_LOCALES.has(first) ? first : null
}

/** `lang` / `dir` attributes for the <html> element. Unknown values fall back to English. */
export function htmlLangAttributes(locale: string | null | undefined): { lang: string; dir: "ltr" | "rtl" } {
  if (!locale || !TRANSLATED_LOCALES.has(locale)) return { lang: "en", dir: "ltr" }
  const language = locale.split("-")[0]
  return { lang: locale, dir: RTL_LANGUAGES.has(language) ? "rtl" : "ltr" }
}
