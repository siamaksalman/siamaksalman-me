import { sql } from "@/lib/db"
import type { Post } from "@/lib/types"

export const POSTS_PAGE_SIZE = 10
export type PostListItem = Pick<
  Post,
  "id" | "title" | "slug" | "excerpt" | "content" | "created_at" | "updated_at" | "published"
>

export async function latestPosts(): Promise<PostListItem[]> {
  return sql`
    SELECT id, title, slug, excerpt, content, created_at, updated_at, published FROM posts
    WHERE published = true ORDER BY created_at DESC LIMIT ${POSTS_PAGE_SIZE}`
}
