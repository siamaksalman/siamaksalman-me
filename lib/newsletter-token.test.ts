import { beforeEach, describe, expect, it } from "vitest"

import { actionUrl, signToken, verifyToken } from "@/lib/newsletter-token"

beforeEach(() => {
  process.env.NEWSLETTER_SECRET = "test-secret-0123456789"
})

describe("newsletter tokens", () => {
  it("verifies a token for the same action and email", () => {
    expect(verifyToken("confirm", "a@example.com", signToken("confirm", "a@example.com"))).toBe(true)
  })

  it("rejects a token reused for another action or email", () => {
    const token = signToken("confirm", "a@example.com")
    expect(verifyToken("unsubscribe", "a@example.com", token)).toBe(false)
    expect(verifyToken("confirm", "b@example.com", token)).toBe(false)
  })

  it("rejects garbage and wrong-length tokens", () => {
    expect(verifyToken("confirm", "a@example.com", "nope")).toBe(false)
    expect(verifyToken("confirm", "a@example.com", "")).toBe(false)
  })

  it("refuses to sign without a strong secret", () => {
    process.env.NEWSLETTER_SECRET = "short"
    expect(() => signToken("confirm", "a@example.com")).toThrow(/NEWSLETTER_SECRET/)
  })

  it("builds a link carrying the email and token", () => {
    const url = new URL(actionUrl("unsubscribe", "a+b@example.com"))
    expect(url.pathname).toBe("/api/newsletter/unsubscribe")
    expect(url.searchParams.get("e")).toBe("a+b@example.com")
    expect(verifyToken("unsubscribe", "a+b@example.com", url.searchParams.get("t")!)).toBe(true)
  })
})
