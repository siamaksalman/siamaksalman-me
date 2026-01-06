import { sql } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const translations = await sql`
      SELECT * FROM post_translations 
      WHERE post_id = ${id}
      ORDER BY language_code
    `
    return NextResponse.json(translations)
  } catch (error) {
    console.error("[v0] Error fetching translations:", error)
    return NextResponse.json({ error: "Failed to fetch translations" }, { status: 500 })
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const body = await request.json()
    const { language_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords } = body

    if (!language_code || !title || !content) {
      return NextResponse.json({ error: "Language code, title, and content are required" }, { status: 400 })
    }

    const [translation] = await sql`
      INSERT INTO post_translations 
        (post_id, language_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords)
      VALUES 
        (${id}, ${language_code}, ${title}, ${content}, ${excerpt || ""}, ${slug}, ${seo_title || null}, ${seo_description || null}, ${seo_keywords || null})
      ON CONFLICT (post_id, language_code) 
      DO UPDATE SET
        title = ${title},
        content = ${content},
        excerpt = ${excerpt || ""},
        slug = ${slug},
        seo_title = ${seo_title || null},
        seo_description = ${seo_description || null},
        seo_keywords = ${seo_keywords || null},
        updated_at = NOW()
      RETURNING *
    `

    return NextResponse.json(translation, { status: 201 })
  } catch (error) {
    console.error("[v0] Error creating translation:", error)
    return NextResponse.json({ error: "Failed to create translation" }, { status: 500 })
  }
}
