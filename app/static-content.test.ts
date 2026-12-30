import { expect, it } from "vitest"
import { retryPost } from "@/lib/git-posts"
import sitemap from "./sitemap"
import { GET as feed } from "./feed.xml/route"
import { GET as brief } from "./llms.txt/route"
import { GET as full } from "./llms-full.txt/route"

it("includes the Git-authored article alongside SQLite articles in public indexes", async () => {
  const path = `/posts/${retryPost.slug}/`
  expect((await sitemap()).some(entry => entry.url.endsWith(path))).toBe(true)
  for (const get of [feed, brief, full]) {
    expect(await (await get()).text()).toContain(path)
  }
})

it("includes every locale home and uses reciprocal canonical URLs in the sitemap", async () => {
  const entries = await sitemap()
  const urls = new Set(entries.map(entry => entry.url))
  expect(urls.size).toBe(entries.length)
  expect(entries[0].alternates?.languages).toHaveProperty("x-default", entries[0].url)
  for (const entry of entries) {
    expect(entry.url.endsWith("/")).toBe(true)
    for (const href of Object.values(entry.alternates?.languages ?? {})) {
      expect(urls.has(String(href))).toBe(true)
      const alternate = entries.find(other => other.url === href)
      expect(alternate?.alternates?.languages).toEqual(entry.alternates?.languages)
    }
  }
})
