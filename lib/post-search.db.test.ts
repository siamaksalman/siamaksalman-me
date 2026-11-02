// Runs the real search SQL against an in-process Postgres (PGlite), so matching,
// ranking and paging are checked against Postgres full-text search itself, not a mock.
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const db = new PGlite()

vi.mock("@/lib/db", () => ({
  // Mirror the neon tagged-template API: interpolations become $1..$n parameters.
  sql: async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.reduce((acc, s, i) => acc + (i > 0 ? `$${i}` : "") + s, "")
    return (await db.query(text, values)).rows
  },
}))

import { getPublishedPostsPage } from "@/lib/post-search"

type Seed = { slug: string; title: string; excerpt: string; content: string; published?: boolean; day: number }

const SEED: Seed[] = [
  {
    slug: "harness",
    title: "Build the Software Factory: Rules and Harnesses for Coding Agents",
    excerpt: "Senior engineers build repeatable agent loops and deterministic harnesses.",
    content: "Parallel experiments run in git worktrees. Orchestration keeps the factory honest. The question now is how to structure it.",
    day: 5,
  },
  {
    slug: "llms",
    title: "The Software Factory Was Built for Humans",
    excerpt: "This whole model was designed for people, not for AI.",
    content: "LLMs don't work that way. They care about context, not process.",
    day: 4,
  },
  {
    slug: "quality",
    title: "Does Code Quality Still Matter in the Age of AI?",
    excerpt: "Max Kanat-Alexander explains when code quality still matters.",
    content: "Durable software needs care. Disposable software does not. Digital teams ship both.",
    day: 3,
  },
  {
    slug: "sleep",
    title: "Agents While You Sleep",
    excerpt: "Keeping an AI agent running around the clock is a weekend project.",
    content: "The pipeline needs a task source, a definition of done, and an allocator. 50% of runs clobbered work. That is why the gate exists. Doing it by hand is hard.",
    day: 2,
  },
  {
    slug: "draft",
    title: "Unpublished Harness Draft",
    excerpt: "Secret harness notes.",
    content: "Should never show up in search.",
    published: false,
    day: 1,
  },
]

const titles = async (q: string) => (await getPublishedPostsPage({ page: 1, q })).posts.map((p) => p.slug)

beforeAll(async () => {
  // Same shape as scripts/migrate-projects-search.sql (generated search_vector + GIN index).
  await db.exec(`
    CREATE TABLE posts (
      id serial PRIMARY KEY,
      slug text UNIQUE NOT NULL,
      title text NOT NULL,
      excerpt text,
      content text NOT NULL,
      published boolean DEFAULT false,
      created_at timestamptz NOT NULL,
      updated_at timestamptz NOT NULL
    );
    ALTER TABLE posts ADD COLUMN search_vector tsvector GENERATED ALWAYS AS (
      setweight(to_tsvector('english', coalesce(title,'')), 'A') ||
      setweight(to_tsvector('english', coalesce(excerpt,'')), 'B') ||
      setweight(to_tsvector('english', coalesce(content,'')), 'C')) STORED;
    CREATE INDEX posts_search_vector_idx ON posts USING GIN (search_vector);
  `)
  for (const p of SEED) {
    const at = new Date(Date.UTC(2026, 9, p.day)).toISOString()
    await db.query(
      "INSERT INTO posts (slug, title, excerpt, content, published, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,$6,$6)",
      [p.slug, p.title, p.excerpt, p.content, p.published ?? true, at],
    )
  }
})

afterAll(async () => {
  await db.close()
})

describe("post search against Postgres", () => {
  it("lists all published posts, newest first, without a query", async () => {
    const r = await getPublishedPostsPage({ page: 1, q: "" })
    expect(r.total).toBe(4)
    expect(r.posts.map((p) => p.slug)).toEqual(["harness", "llms", "quality", "sleep"])
  })

  it("matches whole words and their stems", async () => {
    expect(await titles("harness")).toEqual(["harness"])
    expect(await titles("agents")).toEqual(expect.arrayContaining(["harness", "sleep"]))
  })

  it("prefix-matches the typed word, not its shorter stem (harness doesn't find hard)", async () => {
    // "harness" stems to 'har'; prefixing the stem would also match "hard" in the sleep post.
    expect(await titles("harness")).toEqual(["harness"])
    expect(await titles("harnesses")).toEqual(["harness"])
  })

  it("is case-insensitive", async () => {
    expect(await titles("HARNESS")).toEqual(["harness"])
  })

  it("matches words that only appear in the post body", async () => {
    expect(await titles("allocator")).toEqual(["sleep"])
    expect(await titles("worktrees")).toEqual(["harness"])
  })

  it("matches a singular term against a plural in the body (LLM -> LLMs)", async () => {
    expect(await titles("LLM")).toEqual(["llms"])
  })

  it("matches LLM -> LLMs alongside inflected words and stopwords", async () => {
    expect(await titles("LLM factories")).toEqual(["llms"])
    expect(await titles("factories LLM")).toEqual(["llms"])
    expect(await titles("about LLM")).toEqual(["llms"])
    expect(await titles("the LLM")).toEqual(["llms"])
    expect(await titles("what are LLMs")).toEqual(["llms"])
    expect(await titles("LLM AI")).toEqual(["llms"])
  })

  it("requires short words too (AI, Go) instead of dropping them", async () => {
    expect(await titles("Go harness")).toEqual([])
    expect(await titles("AI orchestr")).toEqual([])
  })

  it("follows Postgres's reading of dangling operators", async () => {
    expect(await titles("LLM or")).toEqual(["llms"])
    expect(await titles("LLM -")).toEqual(["llms"])
  })

  it("matches partial words typed in the body (orchestr -> Orchestration)", async () => {
    expect(await titles("orchestr")).toEqual(["harness"])
  })

  it("matches partial words in titles and excerpts", async () => {
    expect(await titles("harn")).toEqual(["harness"])
    expect(await titles("Kanat")).toEqual(["quality"])
  })

  it("requires every word to match", async () => {
    expect(await titles("software durable")).toEqual(["quality"])
  })

  it("supports quoted phrases, OR and exclusion", async () => {
    expect(await titles('"definition of done"')).toEqual(["sleep"])
    expect((await titles("LLMs or allocator")).sort()).toEqual(["llms", "sleep"])
    expect(await titles("factory -harnesses")).toEqual(["llms"])
  })

  it("never returns unpublished posts", async () => {
    expect(await titles("secret")).toEqual([])
    expect(await titles("draft")).toEqual([])
  })

  it("ranks title matches above body-only matches", async () => {
    const r = await titles("factory")
    expect(r).toEqual(["harness", "llms"])
  })

  it("returns nothing for unknown words", async () => {
    const r = await getPublishedPostsPage({ page: 1, q: "kubernetes" })
    expect(r).toEqual({ posts: [], total: 0, page: 1, totalPages: 1 })
  })

  it("treats query syntax and LIKE wildcards as plain text", async () => {
    for (const q of ["a & b:*", "(", "'", "\\", "%", "_", "!!", ":*", "<->", "50%"]) {
      await expect(getPublishedPostsPage({ page: 1, q })).resolves.toBeDefined()
    }
    // Unescaped, these would be LIKE wildcards and match every post. "50%" matches only the
    // post whose body literally contains it.
    expect(await titles("50%")).toEqual(["sleep"])
    expect(await titles("_")).toEqual([])
  })

  it("handles stopword-only queries without error", async () => {
    await expect(titles("the")).resolves.toBeDefined()
  })

  it("finds stopword-only queries in the post body (why, how to)", async () => {
    expect(await titles("why")).toEqual(["sleep"])
    expect(await titles("how to")).toEqual(["harness"])
    expect(await titles("WHY")).toEqual(["sleep"])
  })

  it("does not substring-match the body when the query has real words", async () => {
    // "git" is a real word, so body matching stays word-based: "Digital" in the quality post
    // must not count.
    expect(await titles("git")).toEqual(["harness"])
  })

  it("does not substring-match the body for one- and two-character queries", async () => {
    // "%" appears only inside "50%" in a post body; substring-matching a query that short
    // would match nearly every body.
    expect(await titles("%")).toEqual([])
  })

  it("clamps a page past the end to the last page of results", async () => {
    const r = await getPublishedPostsPage({ page: 9, q: "software", pageSize: 2 })
    expect(r).toMatchObject({ page: 2, total: 3, totalPages: 2 })
    expect(r.posts).toHaveLength(1)
  })

  it("pages search results and reports the total", async () => {
    const r1 = await getPublishedPostsPage({ page: 1, q: "software", pageSize: 2 })
    const r2 = await getPublishedPostsPage({ page: 2, q: "software", pageSize: 2 })
    expect(r1.total).toBe(3)
    expect(r1.totalPages).toBe(2)
    expect(r1.posts).toHaveLength(2)
    expect(r2.posts).toHaveLength(1)
    const all = [...r1.posts, ...r2.posts].map((p) => p.slug)
    expect(new Set(all).size).toBe(3)
  })
})
