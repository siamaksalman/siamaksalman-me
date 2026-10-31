import { sql } from "@/lib/db"
import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { id } = await params
    const [post] = await sql`
      SELECT id, title, slug, excerpt, content, published, seo_title, seo_description, seo_keywords, faq_suggestions, created_at, updated_at FROM posts WHERE id = ${id}
    `

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 })
    }

    return NextResponse.json(post)
  } catch (error) {
    console.error("[v0] Error fetching post:", error)
    return NextResponse.json({ error: "Failed to fetch post" }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { id } = await params
    const body = await request.json()
    const { title, content, excerpt, published } = body

    console.log("[v0] Updating post:", { id, title, published })

    const [post] = await sql`
      UPDATE posts 
      SET 
        title = ${title},
        content = ${content},
        excerpt = ${excerpt || ""},
        published = ${published},
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, title, slug, excerpt, content, published, seo_title, seo_description, seo_keywords, faq_suggestions, created_at, updated_at
    `

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 })
    }

    console.log("[v0] Post updated successfully")
    return NextResponse.json(post)
  } catch (error) {
    console.error("[v0] Error updating post:", error)
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { id } = await params
    const [post] = await sql`
      DELETE FROM posts WHERE id = ${id} RETURNING id, title, slug, excerpt, content, published, seo_title, seo_description, seo_keywords, faq_suggestions, created_at, updated_at
    `

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error deleting post:", error)
    return NextResponse.json({ error: "Failed to delete post" }, { status: 500 })
  }
}
