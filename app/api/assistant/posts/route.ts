import { NextResponse } from "next/server"
import { insertPost } from "@/lib/posts"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"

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

    return NextResponse.json(
      {
        success: true,
        post,
        access: access.kind,
      },
      { status: 201 },
    )
  } catch (error) {
    console.error("[v0] Assistant post creation error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to create post" },
      { status: 500 },
    )
  }
}
