import type { MetadataRoute } from "next"
import { sql } from "@/lib/db"
import { getSiteUrl } from "@/lib/site"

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

  const englishEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${baseUrl}/posts/${post.slug}`,
    lastModified: new Date(post.updated_at || post.created_at),
  }))

  const localeEntries: MetadataRoute.Sitemap = translations.map((t) => ({
    url: `${baseUrl}/${t.locale_code}/posts/${t.slug}`,
    lastModified: new Date(t.updated_at || t.created_at),
  }))

  return [
    { url: baseUrl, lastModified: new Date() },
    ...englishEntries,
    ...localeEntries,
  ]
}
