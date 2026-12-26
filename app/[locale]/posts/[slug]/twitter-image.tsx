import { sql } from "@/lib/db"
import { hasOnlyLatinGlyphs, OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"
import { SITE_TITLE } from "@/lib/site"

export const alt = SITE_TITLE
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params
  const [row] = await sql`
        SELECT p.title, p.excerpt, p.seo_description,
               pt.title AS t_title, pt.excerpt AS t_excerpt, pt.seo_description AS t_seo_description
        FROM posts p
        LEFT JOIN post_translations pt ON pt.post_id = p.id AND pt.locale_code = ${locale}
        WHERE p.slug = ${slug} AND p.published = true
      `

  if (!row) return renderOgCard({ title: SITE_TITLE })

  const title: string = row.t_title || row.title
  const description: string | undefined = row.t_seo_description || row.t_excerpt || row.seo_description || row.excerpt || undefined

  // Fall back to the English copy for scripts the OG font cannot render (ar, zh, ja, ko).
  const useTranslation = hasOnlyLatinGlyphs(`${title} ${description ?? ""}`)

  return renderOgCard({
    eyebrow: "Writing",
    title: useTranslation ? title : row.title,
    description: useTranslation ? description : row.seo_description || row.excerpt || undefined,
  })
}

export const dynamic = "force-static"

export const dynamicParams = false
export { generateStaticParams } from "./page"
