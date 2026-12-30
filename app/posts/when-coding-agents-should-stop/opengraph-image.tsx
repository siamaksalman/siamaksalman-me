import { retryPost } from "@/lib/git-posts"
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"

export const dynamic = "force-static"
export const alt = retryPost.title
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderOgCard({ eyebrow: "Writing", title: retryPost.title, description: retryPost.excerpt })
}
