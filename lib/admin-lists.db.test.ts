// Runs the admin list SQL against an in-process Postgres (PGlite) with the real column shapes.
import { PGlite } from "@electric-sql/pglite"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

const db = new PGlite()

vi.mock("@/lib/db", () => ({
  sql: async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const text = strings.reduce((acc, s, i) => acc + (i > 0 ? `$${i}` : "") + s, "")
    return (await db.query(text, values)).rows
  },
}))

import { listPostsPage, listProjectsPage } from "@/lib/admin-lists"

const all = { q: "", status: "all" as const }
const ins = (sql: string, params: unknown[] = []) => db.query(sql, params)

async function post(slug: string, o: { title?: string; excerpt?: string; content?: string; published?: boolean; created?: string } = {}) {
  const r = await ins(
    `INSERT INTO posts (slug, title, excerpt, content, published, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $6) RETURNING id`,
    [slug, o.title ?? slug, o.excerpt ?? "", o.content ?? "body", o.published ?? true, o.created ?? "2025-01-01T00:00:00Z"],
  )
  return (r.rows[0] as { id: string }).id
}

beforeAll(async () => {
  await db.exec(`
    CREATE TABLE posts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, excerpt TEXT,
      published BOOLEAN DEFAULT FALSE, seo_title TEXT, seo_description TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE post_translations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
      locale_code VARCHAR(10) NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, slug TEXT NOT NULL,
      UNIQUE(post_id, locale_code)
    );
    CREATE TABLE projects (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name text NOT NULL, slug text UNIQUE NOT NULL, tagline text NOT NULL DEFAULT '',
      description text NOT NULL, url text NOT NULL, image_url text, repo_url text,
      sort_order integer NOT NULL DEFAULT 0, published boolean NOT NULL DEFAULT false,
      seo_title text, seo_description text, seo_keywords text[],
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
    );
  `)
})

afterAll(async () => {
  await db.close()
})

describe("listPostsPage against Postgres", () => {
  it("counts words, treating empty and whitespace-only content as 0", async () => {
    await post("wc-empty", { content: "" })
    await post("wc-space", { content: "  \n\t " })
    await post("wc-normal", { content: "  one two\nthree\t four  " })
    const { items } = await listPostsPage({ ...all, q: "wc-", page: 1 })
    const wc = Object.fromEntries(items.map((i) => [i.slug, i.word_count]))
    expect(wc).toEqual({ "wc-empty": 0, "wc-space": 0, "wc-normal": 4 })
    for (const i of items) expect(i).not.toHaveProperty("content")
  })

  it("returns each post once with all translation locales, and [] when none", async () => {
    const id = await post("tr-three")
    for (const l of ["zh-CN", "es-ES", "fr-FR"]) {
      await ins(`INSERT INTO post_translations (post_id, locale_code, title, content, slug) VALUES ($1,$2,'t','c','s')`, [id, l])
    }
    await post("tr-none")
    const res = await listPostsPage({ ...all, q: "tr-", page: 1 })
    expect(res.total).toBe(2)
    expect(res.items).toHaveLength(2)
    const by = Object.fromEntries(res.items.map((i) => [i.slug, i.translation_locales]))
    expect(by["tr-three"]).toEqual(["es-ES", "fr-FR", "zh-CN"])
    expect(by["tr-none"]).toEqual([])
  })

  it("matches % and _ literally", async () => {
    await post("lit-a", { title: "100% sure" })
    await post("lit-b", { title: "1000 sure" })
    await post("lit-c", { title: "snake_case" })
    await post("lit-d", { title: "snakeXcase" })
    expect((await listPostsPage({ ...all, q: "100%", page: 1 })).items.map((i) => i.slug)).toEqual(["lit-a"])
    expect((await listPostsPage({ ...all, q: "snake_case", page: 1 })).items.map((i) => i.slug)).toEqual(["lit-c"])
  })

  it("matches title, slug and excerpt case-insensitively", async () => {
    await post("ci-one", { title: "Quokka Title" })
    await post("ci-two-wombat", {})
    await post("ci-three", { excerpt: "about a NUMBAT" })
    const slugs = async (q: string) => (await listPostsPage({ ...all, q, page: 1 })).items.map((i) => i.slug)
    expect(await slugs("QUOKKA")).toEqual(["ci-one"])
    expect(await slugs("WOMBAT")).toEqual(["ci-two-wombat"])
    expect(await slugs("numbat")).toEqual(["ci-three"])
  })

  it("filters by status", async () => {
    await post("st-pub", { published: true })
    await post("st-draft", { published: false })
    const s = async (status: "all" | "published" | "draft") =>
      (await listPostsPage({ q: "st-", status, page: 1 })).items.map((i) => i.slug).sort()
    expect(await s("all")).toEqual(["st-draft", "st-pub"])
    expect(await s("published")).toEqual(["st-pub"])
    expect(await s("draft")).toEqual(["st-draft"])
  })

  it("pages consistently with identical created_at, clamps past the end, and never duplicates or skips", async () => {
    for (let i = 0; i < 12; i++) await post(`pg-${String(i).padStart(2, "0")}`, { created: "2024-06-01T00:00:00Z" })
    const p1 = await listPostsPage({ q: "pg-", status: "all", page: 1 })
    const p2 = await listPostsPage({ q: "pg-", status: "all", page: 2 })
    expect(p1.total).toBe(12)
    expect(p1.totalPages).toBe(2)
    expect(p1.items).toHaveLength(10)
    expect(p2.items).toHaveLength(2)
    const slugs = [...p1.items, ...p2.items].map((i) => i.slug)
    expect(new Set(slugs).size).toBe(12)
    const far = await listPostsPage({ q: "pg-", status: "all", page: 99 })
    expect(far.page).toBe(2)
    expect(far.items.map((i) => i.slug)).toEqual(p2.items.map((i) => i.slug))
    const none = await listPostsPage({ q: "zzz-nothing", status: "all", page: 5 })
    expect(none).toEqual({ items: [], total: 0, page: 1, totalPages: 1 })
  })
})

describe("listProjectsPage against Postgres", () => {
  const proj = (slug: string, sort: number, created: string, published = true) =>
    ins(
      `INSERT INTO projects (name, slug, tagline, description, url, sort_order, published, created_at) VALUES ($1,$1,'tag','d','https://x.test',$2,$4,$3)`,
      [slug, sort, created, published],
    )

  it("orders by sort_order ASC then created_at DESC, filters and escapes", async () => {
    await proj("pr-b", 1, "2025-01-01T00:00:00Z")
    await proj("pr-a", 0, "2025-01-01T00:00:00Z")
    await proj("pr-c", 1, "2025-02-01T00:00:00Z", false)
    await proj("pr_d", 2, "2025-01-01T00:00:00Z")
    await proj("prXd", 2, "2025-01-02T00:00:00Z")
    const res = await listProjectsPage({ q: "pr", status: "all", page: 1 })
    expect(res.items.map((i) => i.slug)).toEqual(["pr-a", "pr-c", "pr-b", "prXd", "pr_d"])
    expect(res.total).toBe(5)
    expect((await listProjectsPage({ q: "pr", status: "draft", page: 1 })).items.map((i) => i.slug)).toEqual(["pr-c"])
    expect((await listProjectsPage({ q: "PR_D", status: "all", page: 1 })).items.map((i) => i.slug)).toEqual(["pr_d"])
  })
})
