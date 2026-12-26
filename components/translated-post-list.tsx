
import Link from "next/link"
import { PostIllustration } from "@/components/post-illustration"

// Deliberately no `content`: full post bodies would be serialized into the page payload.
export interface PostListCard {
  id: string
  title: string
  slug: string
  excerpt: string
  created_at: string
  readMinutes: number
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function TranslatedPostList({ initialPosts }: { initialPosts: PostListCard[] }) {
  const posts = initialPosts
  if (posts.length === 0) {
    return (
      <div className="border-t border-border py-16 text-center">
        <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">No posts yet</p>
      </div>
    )
  }

  return (
    <div className="border-t border-border">
      {posts.map((post, index) => {
        const href = `/posts/${post.slug}`
        const mins = post.readMinutes

        return (
          <article key={post.id} className="post-entry animate-fade-up border-b border-border py-8">
            <PostIllustration index={index} />

            <h2 className="font-serif text-xl md:text-2xl leading-snug tracking-tight mb-2">
              <Link href={href} className="hover:text-gold transition-colors">
                {post.title}
              </Link>
            </h2>

            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              {formatDate(post.created_at)} · {mins} min read
            </p>

            <p className="text-sm text-muted-foreground leading-relaxed mb-4 line-clamp-3">
              {post.excerpt}
            </p>

            <Link
              href={href}
              aria-label={`Continue reading: ${post.title}`}
              className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"
            >
              Continue reading →
            </Link>
          </article>
        )
      })}

    </div>
  )
}
