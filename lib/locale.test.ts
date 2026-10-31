import { describe, expect, it } from "vitest"
import { htmlLangAttributes, localeFromPathname } from "@/lib/locale"

describe("localeFromPathname", () => {
  it("detects translated locale prefixes", () => {
    expect(localeFromPathname("/es-ES/posts/hello")).toBe("es-ES")
    expect(localeFromPathname("/ar-SA/posts/hello")).toBe("ar-SA")
  })

  it("ignores English, unknown, and non-locale paths", () => {
    expect(localeFromPathname("/")).toBeNull()
    expect(localeFromPathname("/posts/hello")).toBeNull()
    expect(localeFromPathname("/en/posts/hello")).toBeNull()
    expect(localeFromPathname("/xx-YY/posts/hello")).toBeNull()
    expect(localeFromPathname("/admin")).toBeNull()
  })
})

describe("htmlLangAttributes", () => {
  it("defaults to English LTR", () => {
    expect(htmlLangAttributes(null)).toEqual({ lang: "en", dir: "ltr" })
    expect(htmlLangAttributes("not-a-locale")).toEqual({ lang: "en", dir: "ltr" })
  })

  it("uses the locale as lang and flips direction for Arabic", () => {
    expect(htmlLangAttributes("ja-JP")).toEqual({ lang: "ja-JP", dir: "ltr" })
    expect(htmlLangAttributes("ar-SA")).toEqual({ lang: "ar-SA", dir: "rtl" })
  })
})
