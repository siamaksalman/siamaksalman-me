import { describe, it, expect } from "vitest"
import { buildListHref } from "./list-url"

describe("buildListHref", () => {
  it("returns the bare anchor for no params", () => {
    expect(buildListHref({})).toBe("/#posts")
  })
  it("includes page, q and lang in order", () => {
    expect(buildListHref({ page: 2, q: "ai", lang: "es" })).toBe("/?page=2&q=ai&lang=es#posts")
  })
  it("omits page 1, empty q, and en/empty lang", () => {
    expect(buildListHref({ page: 1, q: "", lang: "en" })).toBe("/#posts")
    expect(buildListHref({ lang: "" })).toBe("/#posts")
  })
  it("encodes q", () => {
    expect(buildListHref({ q: "a&b c" })).toBe("/?q=a%26b+c#posts")
  })
})
