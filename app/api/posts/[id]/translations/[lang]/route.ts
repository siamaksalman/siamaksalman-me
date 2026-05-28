import { sql } from "@/lib/db"
import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"

export async function GET(request: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  try {
    const { id, lang } = await params

    const [translation] = await sql`
      SELECT pt.*
      FROM post_translations pt
      JOIN posts p ON pt.post_id = p.id AND p.published = true
      WHERE pt.post_id = ${id} AND pt.locale_code = ${lang}
    `

    if (!translation) {
      return NextResponse.json({ error: "Translation not found" }, { status: 404 })
    }

    return NextResponse.json(translation)
  } catch (error) {
    console.error("[v0] Error fetching translation:", error)
    return NextResponse.json({ error: "Failed to fetch translation" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { id, lang } = await params

    const [translation] = await sql`
      DELETE FROM post_translations
      WHERE post_id = ${id} AND locale_code = ${lang}
      RETURNING *
    `

    if (!translation) {
      return NextResponse.json({ error: "Translation not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error deleting translation:", error)
    return NextResponse.json({ error: "Failed to delete translation" }, { status: 500 })
  }
}
