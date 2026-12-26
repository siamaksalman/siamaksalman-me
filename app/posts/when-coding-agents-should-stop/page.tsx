import Link from "next/link"
import { TranslatedPostContent } from "@/components/translated-post-content"
import { retryPost as post } from "@/lib/git-posts"
import { getSiteUrl } from "@/lib/site"

const url = `${getSiteUrl()}/posts/${post.slug}`

export const metadata = {
  title: post.title,
  description: post.excerpt,
  alternates: { canonical: url },
  openGraph: { type: "article", url, title: post.title, description: post.excerpt, publishedTime: post.created_at },
}

export default function RetryArticle() {
  return (
    <main className="max-w-3xl mx-auto px-6 md:px-10 py-16">
      <Link href="/posts" className="inline-block mb-12 font-mono text-xs uppercase tracking-widest">
        ← All articles
      </Link>
      <TranslatedPostContent post={post} translation={null} url={url} />
    </main>
  )
}
