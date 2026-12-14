import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/email", () => ({ sendEmails: vi.fn() }))
vi.mock("@/lib/content-auth", () => ({
  requireContentAccess: vi.fn(),
  unauthorized: () => new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 }),
}))

import { requireContentAccess } from "@/lib/content-auth"
import { sql } from "@/lib/db"
import { sendEmails } from "@/lib/email"
import { POST } from "@/app/api/admin/newsletter/send/route"

const sqlMock = vi.mocked(sql)
const emailMock = vi.mocked(sendEmails)
const post = { title: "Hello <b>", slug: "hello", excerpt: "Intro" }
const send = (body: unknown) =>
  POST(new Request("http://x/api/admin/newsletter/send", { method: "POST", body: JSON.stringify(body) }))

beforeEach(() => {
  process.env.NEWSLETTER_SECRET = "test-secret-0123456789"
  vi.mocked(requireContentAccess).mockReset().mockResolvedValue({ kind: "session", user: { id: "1", username: "me" } })
  sqlMock.mockReset()
  emailMock.mockReset().mockImplementation(async (m) => ({ sent: m.length, failed: 0 }))
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("POST /api/admin/newsletter/send", () => {
  it("requires admin access", async () => {
    vi.mocked(requireContentAccess).mockResolvedValue(null)
    expect((await send({ slug: "hello" })).status).toBe(401)
    expect(emailMock).not.toHaveBeenCalled()
  })

  it("emails every active subscriber with an unsubscribe link and header", async () => {
    sqlMock
      .mockResolvedValueOnce([post]) // claim
      .mockResolvedValueOnce([{ email: "a@example.com" }, { email: "b@example.com" }]) // subscribers
    const res = await send({ slug: "hello" })
    expect(await res.json()).toEqual({ ok: true, sent: 2, failed: 0 })
    const messages = emailMock.mock.calls[0][0]
    expect(messages.map((m) => m.to)).toEqual(["a@example.com", "b@example.com"])
    expect(messages[0].text).toContain("/api/newsletter/unsubscribe?")
    expect(messages[0].headers?.["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click")
    expect(messages[0].html).toContain("Hello &#60;b&#62;")
  })

  it("refuses to send a post twice", async () => {
    sqlMock.mockResolvedValueOnce([]).mockResolvedValueOnce([{ published: true, newsletter_sent_at: "x" }])
    const res = await send({ slug: "hello" })
    expect(res.status).toBe(409)
    expect(emailMock).not.toHaveBeenCalled()
  })

  it("refuses unpublished posts and unknown slugs", async () => {
    sqlMock.mockResolvedValueOnce([]).mockResolvedValueOnce([{ published: false, newsletter_sent_at: null }])
    expect((await send({ slug: "draft" })).status).toBe(409)
    sqlMock.mockResolvedValueOnce([]).mockResolvedValueOnce([])
    expect((await send({ slug: "nope" })).status).toBe(404)
  })

  it("releases the claim when nothing could be sent", async () => {
    sqlMock.mockResolvedValueOnce([post]).mockResolvedValueOnce([{ email: "a@example.com" }]).mockResolvedValue([])
    emailMock.mockResolvedValue({ sent: 0, failed: 1 })
    const res = await send({ slug: "hello" })
    expect(res.status).toBe(502)
    expect(sqlMock).toHaveBeenCalledTimes(3) // claim, list, release
  })

  it("test mode sends one copy and never marks the post as sent", async () => {
    sqlMock.mockResolvedValueOnce([post])
    const res = await send({ slug: "hello", to: "me@example.com" })
    expect(res.status).toBe(200)
    expect(emailMock.mock.calls[0][0]).toHaveLength(1)
    expect(sqlMock).toHaveBeenCalledTimes(1)
  })
})
