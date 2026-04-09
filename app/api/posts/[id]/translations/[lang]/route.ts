import { sql } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ id: string; lang: string }> }) {
  try {
    const { id, lang } = await params

    const [translation] = await sql`
      SELECT * FROM post_translations
      WHERE post_id = ${id} AND locale_code = ${lang}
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
