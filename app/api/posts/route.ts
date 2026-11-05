import { sql } from "@/lib/db"
import { NextResponse } from "next/server"
import { insertPost } from "@/lib/posts"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { parseAdminListQuery } from "@/lib/admin-list-utils"
import { listPostsPage } from "@/lib/admin-lists"

export async function GET(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const query = parseAdminListQuery(new URL(request.url).searchParams)
    if (query && "error" in query) {
      return NextResponse.json({ error: query.error }, { status: 400 })
    }
    if (query) {
      return NextResponse.json(await listPostsPage(query))
    }

    const posts = await sql`SELECT id, title, slug, excerpt, content, published, seo_title, seo_description, seo_keywords, faq_suggestions, created_at, updated_at FROM posts ORDER BY created_at DESC`
    return NextResponse.json(posts)
  } catch (error) {
    console.error("[v0] Error fetching posts:", error)
    return NextResponse.json({ error: "Failed to fetch posts" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const body = await request.json()
    const { title, content, excerpt, published = false, slug } = body

    if (!title || !content) {
      return NextResponse.json({ error: "Title and content are required" }, { status: 400 })
    }

    const post = await insertPost({ title, content, excerpt, published, slug })

    return NextResponse.json(post, { status: 201 })
  } catch (error) {
    console.error("[v0] Error creating post:", error)
    return NextResponse.json({ error: "Failed to create post" }, { status: 500 })
  }
}
