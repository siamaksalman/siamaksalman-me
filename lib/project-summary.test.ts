import { describe, expect, it } from "vitest"
import { projectSummary } from "@/lib/project-summary"

const base = { seo_description: null, tagline: "", description: "Body text." }

describe("projectSummary", () => {
  it("prefers seo_description, then tagline, then the description excerpt", () => {
    expect(projectSummary({ seo_description: "seo", tagline: "tag", description: "d" })).toBe("seo")
    expect(projectSummary({ seo_description: null, tagline: "tag", description: "d" })).toBe("tag")
    expect(projectSummary({ seo_description: "  ", tagline: " ", description: "From body" })).toBe("From body")
  })

  it("strips Markdown syntax", () => {
    const md =
      "# Title\n\nSome **bold** and _em_ with [a link](https://x.test) and `code`.\n\n```js\nconst a = 1\n```\n\n![alt](https://x.test/i.png)\n\n- item one\n1. item two"
    expect(projectSummary({ ...base, description: md })).toBe(
      "Title Some bold and em with a link and code. item one item two",
    )
  })

  it("cuts to 160 chars at a word boundary with an ellipsis", () => {
    const out = projectSummary({ ...base, description: "word ".repeat(100) })
    expect(out.length).toBeLessThanOrEqual(160)
    expect(out.endsWith("…")).toBe(true)
    expect(out.slice(0, -1).endsWith("word")).toBe(true)
  })

  it("returns an empty string for an empty description", () => {
    expect(projectSummary({ ...base, description: "" })).toBe("")
  })
})
