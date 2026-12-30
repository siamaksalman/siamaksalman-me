import { gitPosts } from "@/lib/git-posts"
import Link from "next/link"
import type { Metadata } from "next"
import { listPublishedPosts } from "@/lib/posts"
import { FEED_ALTERNATE_TYPES, getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"
import {
  buildBreadcrumbTrail,
  buildGraphJsonLd,
  buildPostIndexSchema,
  serializeJsonLd,
} from "@/lib/seo"

// Rendered per request so a newly published post is linked immediately.
export const dynamic = "force-static"

const TITLE = "All Articles"
const DESCRIPTION =
  "Every article by Siamak Salman on AI coding agents, software factories, verification loops and engineering leadership."

// Next.js replaces (not merges) nested metadata objects, so repeat siteName/locale/card.
export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/posts", types: FEED_ALTERNATE_TYPES },
  openGraph: {
    images: [`/posts/opengraph-image.png`],
    type: "website",
    url: "/posts",
    siteName: SITE_NAME,
    locale: "en_US",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    images: [`/posts/twitter-image.png`],
    card: "summary_large_image",
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
    title: TITLE,
    description: DESCRIPTION,
  },
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export default async function PostsIndexPage() {
  const baseUrl = getSiteUrl()
  const posts = [...gitPosts, ...(await listPublishedPosts())]

  const jsonLd = buildGraphJsonLd([
    buildPostIndexSchema(posts, baseUrl),
    buildBreadcrumbTrail([
      { name: "Home", url: `${baseUrl}/` },
      { name: "Articles", url: `${baseUrl}/posts/` },
    ]),
  ])

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <main className="min-h-screen">
        <div className="max-w-4xl mx-auto px-6 md:px-10">
          <header className="pt-16 md:pt-24 pb-12">
            <Link
              href="/"
              className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Home
            </Link>
          </header>

          <section aria-labelledby="articles-heading" className="pb-20">
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              Writing
            </p>
            <h1
              id="articles-heading"
              className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
            >
              All Articles
            </h1>

            {posts.length === 0 ? (
              <p className="border-t border-border py-16 text-center font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
                No posts yet
              </p>
            ) : (
              <ul className="border-t border-border list-none p-0 m-0">
                {posts.map((post) => (
                  <li key={post.slug} className="border-b border-border py-6">
                    <h2 className="font-serif text-xl leading-snug mb-2">
                      <Link href={`/posts/${post.slug}`} className="hover:underline underline-offset-4">
                        {post.title}
                      </Link>
                    </h2>
                    <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-2">
                      <time dateTime={new Date(post.created_at).toISOString()}>
                        {formatDate(post.created_at)}
                      </time>
                    </p>
                    {post.excerpt && (
                      <p className="text-sm leading-[1.85] text-muted-foreground max-w-2xl">{post.excerpt}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  )
}
