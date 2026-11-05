import type { MetadataRoute } from "next"
import { sql } from "@/lib/db"
import { getSiteUrl } from "@/lib/site"
import { buildLocalizedPostUrls } from "@/lib/seo"
import { listProjects } from "@/lib/projects"

// The sitemap must read the database on every request. A cached sitemap (build-time
// prerender, or ISR with `revalidate`) also puts the Neon HTTP queries in Next's fetch
// data cache, which is stale-while-revalidate and survives deploys, so newly published
// posts stayed missing for days. The feed and post pages are dynamic for the same reason.
export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl()

  if (!process.env.DATABASE_URL) {
    return [{ url: baseUrl, lastModified: new Date() }]
  }

  const posts = (await sql`
    SELECT slug, updated_at, created_at FROM posts WHERE published = true
  `) as Array<{ slug: string; updated_at: string; created_at: string }>

  const translations = (await sql`
    SELECT pt.locale_code, p.slug, pt.updated_at, pt.created_at
    FROM post_translations pt
    JOIN posts p ON pt.post_id = p.id
    WHERE p.published = true
  `) as Array<{ locale_code: string; slug: string; updated_at: string; created_at: string }>

  const localesBySlug = new Map<string, string[]>()
  for (const t of translations) {
    localesBySlug.set(t.slug, [...(localesBySlug.get(t.slug) ?? []), t.locale_code])
  }
  const alternatesFor = (slug: string) => ({
    languages: buildLocalizedPostUrls(
      { en: slug, ...Object.fromEntries((localesBySlug.get(slug) ?? []).map((l) => [l, slug])) },
      baseUrl,
    ),
  })

  const englishEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/posts/${post.slug}`,
    lastModified: new Date(post.updated_at || post.created_at),
    changeFrequency: "monthly",
    priority: 0.8,
    alternates: alternatesFor(post.slug),
  }))

  const localeEntries: MetadataRoute.Sitemap = translations.map((t) => ({
    url: `${baseUrl}/${t.locale_code}/posts/${t.slug}`,
    lastModified: new Date(t.updated_at || t.created_at),
    changeFrequency: "monthly",
    priority: 0.6,
    alternates: alternatesFor(t.slug),
  }))

  let projects: Awaited<ReturnType<typeof listProjects>> = []
  try {
    projects = await listProjects({ published: true })
  } catch (error) {
    console.error("[v0] sitemap: failed to load projects", error)
  }
  const projectEntries: MetadataRoute.Sitemap = projects.map((p) => ({
    url: `${baseUrl}/projects/${p.slug}`,
    lastModified: new Date(p.updated_at || p.created_at),
    changeFrequency: "monthly",
    priority: 0.7,
  }))

  const latest = posts.reduce<Date | undefined>((acc, p) => {
    const d = new Date(p.updated_at || p.created_at)
    return !acc || d > acc ? d : acc
  }, undefined)

  return [
    { url: baseUrl, lastModified: latest ?? new Date(), changeFrequency: "weekly", priority: 1 },
    { url: `${baseUrl}/posts`, lastModified: latest ?? new Date(), changeFrequency: "weekly", priority: 0.9 },
    ...(projects.length > 0
      ? [{ url: `${baseUrl}/projects`, changeFrequency: "monthly" as const, priority: 0.7 }]
      : []),
    ...projectEntries,
    ...englishEntries,
    ...localeEntries,
  ]
}
