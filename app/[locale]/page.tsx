import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import type { Metadata } from "next"
import { PostIllustration } from "@/components/post-illustration"
import { LOCALE_COPY, buildHomeAlternateLanguages, type LocaleCopy } from "@/lib/locale-copy"
import { getLocalizedPostsPage } from "@/lib/locale-posts"
import { parseListParams } from "@/lib/post-search"
import { toOgLocale } from "@/lib/seo"
import { FEED_ALTERNATE_TYPES, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"
import { SUPPORTED_LANGUAGES } from "@/lib/types"
import { isStaticExportEnabled } from "@/lib/static-export"

export const dynamic = "force-dynamic"
export const revalidate = 0

// In static export, /?page=N is the dynamic host's concern; export only page 1.
const STATIC_MODE = isStaticExportEnabled()

const VALID_LOCALES: string[] = SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((l) => l.locale)

interface PageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ page?: string }>
}

export function generateStaticParams() {
  // Locales are a fixed set (no DB involved), so every build enumerates them.
  return VALID_LOCALES.map((locale) => ({ locale }))
}

function copyFor(locale: string): LocaleCopy | null {
  return VALID_LOCALES.includes(locale) ? LOCALE_COPY[locale as keyof typeof LOCALE_COPY] : null
}

function pageHref(locale: string, page: number) {
  return page > 1 ? `/${locale}?page=${page}` : `/${locale}`
}

export async function generateMetadata({ params, searchParams }: PageProps): Promise<Metadata> {
  const { locale } = await params
  const copy = copyFor(locale)
  if (!copy) return { title: "Not Found", robots: { index: false, follow: false } }

  // Export mode prerenders canonical page 1; awaiting request-time searchParams here
  // flags the route dynamic and aborts `output: 'export'`.
  const staticMode = isStaticExportEnabled()
  const { page } = parseListParams(staticMode ? {} : await searchParams)
  const canonical = pageHref(locale, page)
  const title = `${copy.title} — ${copy.tagline}`
  const description = copy.intro

  return {
    title: { absolute: title },
    description,
    openGraph: {
      type: "website",
      url: canonical,
      siteName: SITE_NAME,
      locale: toOgLocale(locale),
      alternateLocale: ["en", ...VALID_LOCALES].filter((l) => l !== locale).map(toOgLocale),
      title,
      description,
    },
    twitter: {
      card: "summary_large_image",
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
      title,
      description,
    },
    alternates: {
      canonical,
      ...(page > 1 ? {} : { languages: buildHomeAlternateLanguages() }),
      types: FEED_ALTERNATE_TYPES,
    },
  }
}

function formatDate(dateStr: string, locale: string) {
  try {
    return new Date(dateStr).toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" })
  } catch {
    return dateStr
  }
}

const linkClass =
  "font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"

export default async function LocaleHomePage({ params, searchParams }: PageProps) {
  const { locale } = await params
  const copy = copyFor(locale)
  if (!copy) notFound()

  const sp = await searchParams
  const { page: requestedPage } = parseListParams(sp)
  const { items, page, totalPages } = await getLocalizedPostsPage(locale, { page: STATIC_MODE ? 1 : requestedPage })
  // An explicit out-of-range page redirects to the clamped page so the canonical is valid.
  if (page !== requestedPage && sp.page !== undefined && !STATIC_MODE) redirect(pageHref(locale, page))

  return (
    <main className="min-h-screen">
      <div className="max-w-4xl mx-auto px-6 md:px-10">
        <header>
          <section aria-label={copy.title} className="pt-20 md:pt-28 pb-16 md:pb-20">
            <h1 className="font-serif text-[3.5rem] md:text-[5rem] lg:text-[6rem] leading-[0.92] tracking-tight mb-5">
              {copy.title}
            </h1>
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-6">
              {copy.tagline}
            </p>
            <p className="text-sm leading-[1.85] text-muted-foreground max-w-sm">{copy.intro}</p>
          </section>
        </header>

        <section id="posts" aria-labelledby="writing-heading" className="py-16 md:py-20">
          <h2
            id="writing-heading"
            className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
          >
            {copy.writing}
          </h2>

          {items.length === 0 ? (
            <div className="border-t border-border py-16 text-center">
              <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
                {copy.noPosts}
              </p>
            </div>
          ) : (
            <div className="border-t border-border">
              {items.map((post, index) => {
                const href = post.translated ? `/${locale}/posts/${post.slug}` : `/posts/${post.slug}`
                return (
                  <article key={post.id} className="post-entry border-b border-border py-8">
                    <PostIllustration index={index} />
                    <h3 className="font-serif text-xl md:text-2xl leading-snug tracking-tight mb-2">
                      <Link href={href} className="hover:text-gold transition-colors">
                        {post.title}
                      </Link>
                    </h3>
                    <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
                      {formatDate(post.created_at, locale)}
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-3">
                      {post.excerpt}
                    </p>
                    <Link href={href} aria-label={`${copy.readMore}: ${post.title}`} className={linkClass}>
                      {copy.readMore}
                    </Link>
                  </article>
                )
              })}
            </div>
          )}

          {totalPages > 1 && !STATIC_MODE && (
            <nav className="flex items-center justify-between pt-8" aria-label="Pagination">
              {page > 1 ? (
                <Link href={pageHref(locale, page - 1)} rel="prev" className={linkClass}>
                  {copy.prev}
                </Link>
              ) : (
                <span />
              )}
              <span className="font-mono text-[10px] tracking-widest text-muted-foreground">
                {page} / {totalPages}
              </span>
              {page < totalPages ? (
                <Link href={pageHref(locale, page + 1)} rel="next" className={linkClass}>
                  {copy.next}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </div>
    </main>
  )
}
