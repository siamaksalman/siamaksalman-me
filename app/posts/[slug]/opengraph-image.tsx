import { sql } from "@/lib/db"
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"
import { SITE_TITLE } from "@/lib/site"

export const alt = SITE_TITLE
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [post] = await sql`SELECT title, excerpt, seo_description FROM posts WHERE slug = ${slug} AND published = true`

  if (!post) return renderOgCard({ title: SITE_TITLE })

  return renderOgCard({
    eyebrow: "Writing",
    title: post.title,
    description: post.seo_description || post.excerpt || undefined,
  })
}

export const dynamic = "force-static"

export const dynamicParams = false
export { generateStaticParams } from "./page"
