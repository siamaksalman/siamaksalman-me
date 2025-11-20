import { sql } from "@/lib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const [post] = await sql`
      SELECT * FROM posts WHERE id = ${id}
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
    const { id } = await params
    const body = await request.json()
    const { title, content, excerpt, published } = body

    const updates: string[] = []
    const values: any[] = []

    if (title !== undefined) {
      updates.push(`title = $${updates.length + 1}`)
      values.push(title)
    }
    if (content !== undefined) {
      updates.push(`content = $${updates.length + 1}`)
      values.push(content)
    }
    if (excerpt !== undefined) {
      updates.push(`excerpt = $${updates.length + 1}`)
      values.push(excerpt)
    }
    if (published !== undefined) {
      updates.push(`published = $${updates.length + 1}`)
      values.push(published)
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 })
    }

    updates.push(`updated_at = NOW()`)
    values.push(id)

    const [post] = await sql(`UPDATE posts SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING *`, values)

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 })
    }

    return NextResponse.json(post)
  } catch (error) {
    console.error("[v0] Error updating post:", error)
    return NextResponse.json({ error: "Failed to update post" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const [post] = await sql`
      DELETE FROM posts WHERE id = ${id} RETURNING *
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
