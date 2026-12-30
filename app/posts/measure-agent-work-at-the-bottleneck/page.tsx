import { buildArticleSchema, buildBreadcrumbSchema, buildGraphJsonLd, serializeJsonLd } from "@/lib/seo"
import Link from "next/link"
import { TranslatedPostContent } from "@/components/translated-post-content"
import { bottleneckPost as post } from "@/lib/git-posts"
import { getSiteUrl } from "@/lib/site"

const baseUrl = getSiteUrl()
const url = `${baseUrl}/posts/${post.slug}/`

export const metadata = {
  title: post.title,
  description: post.excerpt,
  alternates: { canonical: url },
  openGraph: {
    images: [`/posts/${post.slug}/opengraph-image.png`],
    type: "article", url, title: post.title, description: post.excerpt,
    publishedTime: post.created_at, modifiedTime: post.updated_at,
  },
  twitter: {
    images: [`/posts/${post.slug}/twitter-image.png`],
    card: "summary_large_image", title: post.title, description: post.excerpt,
  },
}

export default function BottleneckArticle() {
  const graph = buildGraphJsonLd([
    buildArticleSchema(post, null, baseUrl),
    buildBreadcrumbSchema(post.title, url, baseUrl),
  ])
  return (
    <main className="max-w-3xl mx-auto px-6 md:px-10 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(graph) }} />
      <Link href="/posts" className="inline-block mb-12 font-mono text-xs uppercase tracking-widest">
        ← All articles
      </Link>
      <TranslatedPostContent post={post} translation={null} url={url} />
    </main>
  )
}
