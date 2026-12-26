import { sql } from "@/lib/db"
import type { Post } from "@/lib/types"

export type PostIndexItem = Pick<Post, "title" | "slug" | "excerpt" | "created_at">

/** Every published post, newest first. Backs the crawlable /posts index (no pagination). */
export async function listPublishedPosts(): Promise<PostIndexItem[]> {
  const rows = await sql`
    SELECT title, slug, excerpt, created_at FROM posts
    WHERE published = true
    ORDER BY created_at DESC`
  return rows as PostIndexItem[]
}
