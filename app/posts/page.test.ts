import { renderToStaticMarkup } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/posts", () => ({ listPublishedPosts: vi.fn() }))

import PostsIndexPage, { dynamic, metadata } from "@/app/posts/page"
import { listPublishedPosts } from "@/lib/posts"

const listMock = vi.mocked(listPublishedPosts)

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://siamaksalman.me")
  listMock.mockResolvedValue(
    Array.from({ length: 12 }, (_, i) => ({
      title: `Post ${i}`,
      slug: `post-${i}`,
      excerpt: `Excerpt ${i}`,
      created_at: "2026-01-06T08:24:24.118Z",
    })),
  )
})

describe("/posts index", () => {
  it("renders a plain <a href> to every published post in server HTML", async () => {
    const html = renderToStaticMarkup(await PostsIndexPage())
    for (let i = 0; i < 12; i++) expect(html).toContain(`href="/posts/post-${i}"`)
  })

  it("has a unique title, description and self-referencing canonical", () => {
    expect(metadata.title).toBe("All Articles")
    expect(String(metadata.description).length).toBeLessThanOrEqual(160)
    expect(metadata.alternates?.canonical).toBe("/posts")
    expect(dynamic).toBe("force-dynamic")
  })
})
