import { DatabaseSync } from "node:sqlite"
import { afterAll, describe, expect, it } from "vitest"
import { listProjects } from "./projects"
import { latestPosts } from "./post-search"
import { getLocalizedPostsPage } from "./locale-posts"

const db = new DatabaseSync("content.sqlite", { readOnly: true })
afterAll(() => db.close())

describe("public content snapshot", () => {
  it("contains only published content and intact translation references", () => {
    expect(db.prepare("PRAGMA integrity_check").get()?.integrity_check).toBe("ok")
    expect(db.prepare("PRAGMA foreign_key_check").all()).toEqual([])
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type='table' ORDER BY name").all()
    expect(tables.map(row => row.name)).toEqual(["post_translations", "posts", "projects"])
    for (const { name } of tables) {
      const columns = db.prepare("SELECT name FROM pragma_table_info(?)").all(name)
      for (const column of columns) expect(column.name).not.toMatch(/password|hash|secret|email|token/i)
    }
    for (const table of ["posts", "projects"]) {
      expect(db.prepare(`SELECT id FROM ${table} WHERE published IS NOT 1`).all()).toEqual([])
    }
  })

  it("renders the public lists from the real snapshot", async () => {
    const posts = await latestPosts()
    expect(posts.length).toBeGreaterThan(0)
    expect(posts.every(post => post.published === true)).toBe(true)
    expect((await getLocalizedPostsPage("de-DE", { page: 1 })).total).toBeGreaterThanOrEqual(posts.length)
    expect(await listProjects({ published: false })).toEqual([])
    expect((await listProjects({ published: true })).length).toBe(db.prepare("SELECT COUNT(*) AS n FROM projects").get()?.n)
  })
})
