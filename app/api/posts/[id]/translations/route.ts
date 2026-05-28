import { sql } from "@/lib/db"
import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const translations = await sql`
      SELECT pt.*
      FROM post_translations pt
      JOIN posts p ON pt.post_id = p.id AND p.published = true
      WHERE pt.post_id = ${id}
      ORDER BY pt.locale_code
    `
    return NextResponse.json(translations)
  } catch (error) {
    console.error("[v0] Error fetching translations:", error)
    return NextResponse.json({ error: "Failed to fetch translations" }, { status: 500 })
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { id } = await params
    const body = await request.json()
    const { locale_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords, faq_suggestions } = body

    if (!locale_code || !title || !content) {
      return NextResponse.json({ error: "Locale code, title, and content are required" }, { status: 400 })
    }

    const [translation] = await sql`
      INSERT INTO post_translations
        (post_id, locale_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords, faq_suggestions)
      VALUES
        (${id}, ${locale_code}, ${title}, ${content}, ${excerpt || ""}, ${slug}, ${seo_title || null}, ${seo_description || null}, ${seo_keywords || null}, ${faq_suggestions ? JSON.stringify(faq_suggestions) : null})
      ON CONFLICT (post_id, locale_code)
      DO UPDATE SET
        title = ${title},
        content = ${content},
        excerpt = ${excerpt || ""},
        slug = ${slug},
        seo_title = ${seo_title || null},
        seo_description = ${seo_description || null},
        seo_keywords = ${seo_keywords || null},
        faq_suggestions = ${faq_suggestions ? JSON.stringify(faq_suggestions) : null},
        updated_at = NOW()
      RETURNING *
    `

    return NextResponse.json(translation, { status: 201 })
  } catch (error) {
    console.error("[v0] Error creating translation:", error)
    return NextResponse.json({ error: "Failed to create translation" }, { status: 500 })
  }
}
