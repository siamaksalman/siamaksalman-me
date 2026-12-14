import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/email", () => ({ sendEmails: vi.fn() }))

import { sql } from "@/lib/db"
import { signToken } from "@/lib/newsletter-token"
import * as confirm from "@/app/api/newsletter/confirm/route"
import * as unsubscribe from "@/app/api/newsletter/unsubscribe/route"

const sqlMock = vi.mocked(sql)
const link = (path: string, action: "confirm" | "unsubscribe", email = "a@example.com", token?: string) =>
  new Request(`http://x/api/newsletter/${path}?e=${encodeURIComponent(email)}&t=${token ?? signToken(action, email)}`, {
    method: "POST",
  })

beforeEach(() => {
  process.env.NEWSLETTER_SECRET = "test-secret-0123456789"
  sqlMock.mockReset().mockResolvedValue([{ id: "1" }])
})

describe("confirm / unsubscribe links", () => {
  it("GET only shows a button and never changes data", async () => {
    const res = await confirm.GET(link("confirm", "confirm"))
    expect(res.status).toBe(200)
    expect(await res.text()).toContain("<form")
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("POST confirms with a valid token", async () => {
    const res = await confirm.POST(link("confirm", "confirm"))
    expect(res.status).toBe(200)
    expect(sqlMock).toHaveBeenCalledTimes(1)
    expect(sqlMock.mock.calls[0].slice(1)).toContain("a@example.com")
  })

  it("POST unsubscribes with a valid token (one-click)", async () => {
    const res = await unsubscribe.POST(link("unsubscribe", "unsubscribe"))
    expect(res.status).toBe(200)
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })

  it("rejects a forged token", async () => {
    const res = await unsubscribe.POST(link("unsubscribe", "unsubscribe", "a@example.com", "forged"))
    expect(res.status).toBe(400)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("rejects a confirm token used on the unsubscribe endpoint", async () => {
    const res = await unsubscribe.POST(link("unsubscribe", "confirm"))
    expect(res.status).toBe(400)
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("escapes the email shown on the page", async () => {
    const email = `x"><script>@e.com`
    const res = await confirm.GET(link("confirm", "confirm", email))
    expect(await res.text()).not.toContain("<script>")
  })
})
