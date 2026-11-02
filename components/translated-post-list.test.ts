import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }))

import { type PostListCard, TranslatedPostList } from "@/components/translated-post-list"

const card = (over: Partial<PostListCard> = {}): PostListCard => ({
  id: "p1",
  title: "Build the Software Factory",
  slug: "build-the-software-factory",
  excerpt: "Rules and harnesses for coding agents.",
  created_at: "2026-10-27T00:00:00.000Z",
  readMinutes: 7,
  ...over,
})

const render = (posts: PostListCard[]) =>
  renderToStaticMarkup(createElement(TranslatedPostList, { initialPosts: posts }))

describe("TranslatedPostList", () => {
  it("links the post title itself, so crawlers get descriptive anchor text", () => {
    const html = render([card()])
    expect(html).toMatch(
      /<h2[^>]*><a[^>]*href="\/posts\/build-the-software-factory"[^>]*>Build the Software Factory<\/a>/,
    )
  })

  it("labels the generic 'Continue reading' link with the post title", () => {
    const html = render([card()])
    expect(html).toContain('aria-label="Continue reading: Build the Software Factory"')
  })

  it("shows the precomputed read time", () => {
    expect(render([card({ readMinutes: 7 })])).toMatch(/7(<!-- -->)? min read/)
  })

  it("renders one entry per post with its own links", () => {
    const html = render([card(), card({ id: "p2", slug: "second", title: "Second" })])
    expect(html.match(/<article/g)).toHaveLength(2)
    expect(html).toContain('href="/posts/second"')
  })

  it("shows an empty state when there are no posts", () => {
    expect(render([])).toContain("No posts yet")
  })
})
