import { expect, it } from "vitest"
import { retryPost } from "@/lib/git-posts"
import sitemap from "./sitemap"
import { GET as feed } from "./feed.xml/route"
import { GET as brief } from "./llms.txt/route"
import { GET as full } from "./llms-full.txt/route"

it("includes the Git-authored article alongside SQLite articles in public indexes", async () => {
  const path = `/posts/${retryPost.slug}`
  expect((await sitemap()).some(entry => entry.url.endsWith(path))).toBe(true)
  for (const get of [feed, brief, full]) {
    expect(await (await get()).text()).toContain(path)
  }
})
