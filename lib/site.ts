export function getSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_BASE_URL?.trim()
  if (explicit) {
    return explicit.replace(/\/$/, "")
  }

  if (process.env.VERCEL_ENV === "production") {
    const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    if (productionUrl) {
      return `https://${productionUrl.replace(/\/$/, "")}`
    }

    throw new Error("NEXT_PUBLIC_BASE_URL or VERCEL_PROJECT_PRODUCTION_URL must be set in production")
  }

  const vercelUrl = process.env.VERCEL_URL?.trim()
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/$/, "")}`
  }

  return "http://localhost:3000"
}

// Shared identity used across metadata, JSON-LD, OG images, and the RSS feed.
export const SITE_NAME = "Siamak Salman"
export const SITE_TITLE = "Siamak Salman — Fractional CTO & Writer"
export const SITE_DESCRIPTION =
  "Fractional CTO providing strategic technology leadership for growing businesses. Writing on technology, architecture, and leadership."
export const SITE_TAGLINE = "Fractional CTO · Technical Leadership · Writer"
export const TWITTER_HANDLE = "@batmak_diaries"
export const AUTHOR_NAME = "Siamak Salman"

// Next.js merges metadata shallowly: any page that sets `alternates` must re-include this
// or the RSS <link> disappears from that page.
export const FEED_ALTERNATE_TYPES = {
  "application/rss+xml": [{ url: "/feed.xml", title: `${SITE_NAME} — Writing` }],
}
