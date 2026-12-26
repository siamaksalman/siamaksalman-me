import { existsSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import {
  BLOG_DESCRIPTION,
  BOOKING_URL,
  buildPersonSchema,
  FAQ_PAIRS,
  HOME_DESCRIPTION,
  IDENTITY_PROFILES,
  PORTRAIT_PATH,
  toPostListCard,
} from "@/lib/home-seo"
import type { PostListItem } from "@/lib/post-search"

const BASE = "https://siamaksalman.me"

describe("homepage positioning", () => {
  it("meta description fits the 150–160 char snippet budget and names the AI focus", () => {
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(160)
    expect(HOME_DESCRIPTION).toMatch(/AI-native engineering/i)
    expect(HOME_DESCRIPTION).toMatch(/AI coding agents/i)
  })

  it("blog description names the topics the posts are about", () => {
    expect(BLOG_DESCRIPTION).toMatch(/AI coding agents/i)
    expect(BLOG_DESCRIPTION).toMatch(/software factories/i)
  })

  it("FAQ includes the question bridging the writing to the consulting offer", () => {
    expect(FAQ_PAIRS.map((f) => f.question)).toContain(
      "How do you move an engineering team to AI-native workflows?",
    )
  })

  it("FAQ questions are unique and every answer is non-empty", () => {
    const questions = FAQ_PAIRS.map((f) => f.question)
    expect(new Set(questions).size).toBe(questions.length)
    for (const f of FAQ_PAIRS) expect(f.answer.trim().length).toBeGreaterThan(40)
  })
})

describe("buildPersonSchema", () => {
  const person = buildPersonSchema(BASE)

  it("is a stable, referenceable Person entity", () => {
    expect(person["@type"]).toBe("Person")
    expect(person["@id"]).toBe(`${BASE}/#person`)
    expect(person.url).toBe(BASE)
  })

  it("sameAs lists only external identity profiles", () => {
    expect(person.sameAs).toEqual(IDENTITY_PROFILES)
    expect(person.sameAs).toEqual(
      expect.arrayContaining([
        "https://x.com/batmak_diaries",
        "https://linkedin.com/in/siamaksalman",
        "https://github.com/siamaksalman",
      ]),
    )
    for (const url of person.sameAs) {
      expect(url).toMatch(/^https:\/\//)
      expect(url.startsWith(BASE)).toBe(false) // the site itself is `url`, not an alias
      expect(url).not.toBe(BOOKING_URL) // a booking page is a contact point, not an identity
    }
  })

  it("keeps the booking link as a contact point", () => {
    expect(person.contactPoint).toEqual({
      "@type": "ContactPoint",
      contactType: "Consultation booking",
      url: BOOKING_URL,
    })
  })

  it("knowsAbout leads with the AI topics", () => {
    expect(person.knowsAbout.slice(0, 3)).toEqual([
      "AI-Native Engineering",
      "AI Coding Agents",
      "Agentic Software Development",
    ])
  })

  it("portrait points at a real file with a descriptive name", () => {
    expect(person.image.url).toBe(`${BASE}${PORTRAIT_PATH}`)
    expect(PORTRAIT_PATH).not.toMatch(/placeholder/i)
    expect(existsSync(join(process.cwd(), "public", PORTRAIT_PATH))).toBe(true)
  })
})

describe("toPostListCard", () => {
  const post: PostListItem = {
    id: "p1",
    title: "The Verification Loop",
    slug: "the-verification-loop",
    excerpt: "Why checking beats generating.",
    content: Array.from({ length: 450 }, () => "word").join(" "),
    created_at: "2026-01-06T00:00:00.000Z",
    updated_at: "2026-01-07T00:00:00.000Z",
    published: true,
  }

  it("keeps only the fields the card renders and precomputes read time", () => {
    expect(toPostListCard(post)).toEqual({
      id: "p1",
      title: "The Verification Loop",
      slug: "the-verification-loop",
      excerpt: "Why checking beats generating.",
      created_at: "2026-01-06T00:00:00.000Z",
      readMinutes: 3,
    })
  })

  it("never carries the post body to the client", () => {
    expect(toPostListCard(post)).not.toHaveProperty("content")
  })
})
