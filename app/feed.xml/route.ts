import { withGitPosts } from "@/lib/public-posts"
import { sql } from "@/lib/db"
import { AUTHOR_NAME, getSiteUrl, SITE_DESCRIPTION, SITE_NAME } from "@/lib/site"

export const dynamic = "force-static"

function escapeXml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
}

export async function GET() {
  const baseUrl = getSiteUrl()

  const posts = withGitPosts((await sql`
        SELECT title, slug, excerpt, seo_description, created_at, updated_at
        FROM posts
        WHERE published = true
        ORDER BY created_at DESC
        LIMIT 50
      `) as Array<{
        title: string
        slug: string
        excerpt: string | null
        seo_description: string | null
        created_at: string
        updated_at: string | null
      }>).slice(0, 50)

  const lastBuild = posts[0] ? new Date(posts[0].updated_at || posts[0].created_at) : new Date()

  const items = posts
    .map((post) => {
      const url = `${baseUrl}/posts/${post.slug}/`
      const description = post.seo_description || post.excerpt || ""
      return `    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(post.created_at).toUTCString()}</pubDate>
      <dc:creator>${escapeXml(AUTHOR_NAME)}</dc:creator>
      <description>${escapeXml(description)}</description>
    </item>`
    })
    .join("\n")

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(`${SITE_NAME} — Writing`)}</title>
    <link>${baseUrl}</link>
    <description>${escapeXml(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <lastBuildDate>${lastBuild.toUTCString()}</lastBuildDate>
    <atom:link href="${baseUrl}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}
