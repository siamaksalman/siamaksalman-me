import { describe, expect, it } from "vitest"

import { readTime, readTimeFromWordCount } from "@/lib/read-time"

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ")

describe("readTime", () => {
  it("is at least one minute, even for empty or whitespace-only content", () => {
    expect(readTime("")).toBe(1)
    expect(readTime("   \n\t ")).toBe(1)
    expect(readTime("hello")).toBe(1)
  })

  it("rounds up at 200 words per minute", () => {
    expect(readTime(words(200))).toBe(1)
    expect(readTime(words(201))).toBe(2)
    expect(readTime(words(1000))).toBe(5)
  })

  it("counts words across any whitespace, ignoring leading and trailing runs", () => {
    const text = `  ${words(150)}\n\n\t${words(150)}  `
    expect(readTime(text)).toBe(2)
  })
})

describe("readTimeFromWordCount", () => {
  it("rounds up at 200 wpm with a minimum of 1", () => {
    expect(readTimeFromWordCount(0)).toBe(1)
    expect(readTimeFromWordCount(200)).toBe(1)
    expect(readTimeFromWordCount(201)).toBe(2)
    expect(readTimeFromWordCount(1000)).toBe(5)
  })
})
