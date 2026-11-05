import { describe, it, expect } from "vitest"
import { LOCALE_COPY, buildHomeAlternateLanguages } from "./locale-copy"
import { SUPPORTED_LANGUAGES } from "./types"

const KEYS = ["title", "tagline", "intro", "writing", "readMore", "noPosts", "prev", "next"] as const

describe("LOCALE_COPY", () => {
  const nonEnglish = SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((l) => l.locale)

  it("has a complete entry for every non-English locale", () => {
    for (const locale of nonEnglish) {
      const copy = (LOCALE_COPY as unknown as Record<string, Record<string, string>>)[locale]
      expect(copy, locale).toBeDefined()
      for (const key of KEYS) expect(copy[key]?.trim(), `${locale}.${key}`).toBeTruthy()
    }
  })

  it("has no entry for en and no extras", () => {
    expect(Object.keys(LOCALE_COPY).sort()).toEqual([...nonEnglish].sort())
    expect("en" in LOCALE_COPY).toBe(false)
  })
})

describe("buildHomeAlternateLanguages", () => {
  it("maps x-default and en to / and each locale to its homepage", () => {
    const langs = buildHomeAlternateLanguages()
    const nonEnglish = SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((l) => l.locale)
    expect(Object.keys(langs).sort()).toEqual(["en", "x-default", ...nonEnglish].sort())
    expect(langs["x-default"]).toBe("/")
    expect(langs.en).toBe("/")
    for (const l of nonEnglish) expect(langs[l]).toBe(`/${l}`)
  })
})
