import { slugifyPostTitle } from "@/lib/posts"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

export function normalizeLocale(input: string) {
  const value = input.trim().toLowerCase().replace(/_/g, "-")
  if (!value) return null

  const match = SUPPORTED_LANGUAGES.find((lang) => lang.code === value || lang.locale.toLowerCase() === value)
  return match?.locale ?? null
}

export function supportedLocaleList() {
  return SUPPORTED_LANGUAGES.map((lang) => (lang.locale === lang.code ? lang.locale : `${lang.locale} (${lang.code})`)).join(", ")
}

export function translationSlug({
  slug,
  title,
  baseSlug,
  locale,
}: {
  slug?: string
  title: string
  baseSlug: string
  locale: string
}) {
  // slugifyPostTitle strips non-ASCII; an empty fallback tells us nothing usable was left.
  const candidate = slugifyPostTitle(slug?.trim() || title, "")
  if (candidate) return candidate

  const code = SUPPORTED_LANGUAGES.find((lang) => lang.locale === locale)?.code ?? locale
  return `${baseSlug}-${code}`
}
