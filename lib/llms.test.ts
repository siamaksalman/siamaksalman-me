import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { buildLlmsFullTxt, buildLlmsTxt } from "./llms"

const BASE = "https://example.com"
const posts = [
  { title: "Post A", slug: "post-a", excerpt: "Excerpt A", seo_description: null, content: "# Body A\n\ntext", created_at: "2026-10-31T10:00:00Z" },
]
const projects = [{ name: "gitaccord", slug: "gitaccord", summary: "Git hooks for agents" }]

describe("llms.txt", () => {
  it("starts with an H1 and a blockquote summary, and links every post", () => {
    const out = buildLlmsTxt(BASE, posts, projects)
    expect(out.startsWith("# Siamak Salman\n\n> ")).toBe(true)
    expect(out).toContain("- [Post A](https://example.com/posts/post-a/): Excerpt A")
    expect(out).toContain("- [gitaccord](https://example.com/projects/gitaccord/): Git hooks for agents")
    expect(out).toContain("https://example.com/llms-full.txt")
  })

  it("full text includes post bodies and the FAQ", () => {
    const out = buildLlmsFullTxt(BASE, posts, projects)
    expect(out).toContain("# Body A")
    expect(out).toContain("Published: 2026-10-31")
    expect(out).toContain("## FAQ")
  })
})
