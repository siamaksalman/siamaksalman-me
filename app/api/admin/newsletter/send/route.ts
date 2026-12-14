import { NextResponse } from "next/server"

import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { sql } from "@/lib/db"
import { listActiveSubscribers, normalizeEmail, sendPost } from "@/lib/newsletter"

// Sending is sequential over SMTP, so allow a long run for bigger lists.
export const maxDuration = 300

// POST { slug }            -> email the published post to every confirmed subscriber, once.
// POST { slug, to: email } -> send a test copy to one address; nothing is marked as sent.
export async function POST(request: Request) {
  const access = await requireContentAccess(request)
  if (!access) return unauthorized()

  let body: { slug?: unknown; to?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 })
  }
  if (typeof body.slug !== "string" || !body.slug) {
    return NextResponse.json({ error: "slug is required" }, { status: 400 })
  }
  const slug = body.slug

  try {
    if (body.to !== undefined) {
      const to = normalizeEmail(body.to)
      if (!to) return NextResponse.json({ error: "Invalid test address" }, { status: 400 })
      const [post] = await sql`SELECT title, slug, excerpt FROM posts WHERE slug = ${slug}`
      if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 })
      const result = await sendPost(post, [to])
      return NextResponse.json({ ok: result.sent === 1, test: true, ...result }, { status: result.sent === 1 ? 200 : 502 })
    }

    // Atomic claim: only one request can ever flip newsletter_sent_at, so a post can't go out twice.
    const [post] = await sql`
      UPDATE posts SET newsletter_sent_at = NOW()
      WHERE slug = ${slug} AND published = true AND newsletter_sent_at IS NULL
      RETURNING title, slug, excerpt
    `
    if (!post) {
      const [existing] = await sql`SELECT published, newsletter_sent_at FROM posts WHERE slug = ${slug}`
      if (!existing) return NextResponse.json({ error: "Post not found" }, { status: 404 })
      const error = !existing.published ? "Post is not published" : "Newsletter already sent for this post"
      return NextResponse.json({ error }, { status: 409 })
    }

    const release = () => sql`UPDATE posts SET newsletter_sent_at = NULL WHERE slug = ${slug}`

    try {
      const recipients = await listActiveSubscribers()
      if (recipients.length === 0) {
        await release()
        return NextResponse.json({ ok: true, sent: 0, failed: 0, note: "No confirmed subscribers yet" })
      }
      const result = await sendPost(post, recipients)
      if (result.sent === 0) {
        await release() // nothing went out, so allow a retry
        return NextResponse.json({ error: "Sending failed", ...result }, { status: 502 })
      }
      return NextResponse.json({ ok: true, ...result })
    } catch (error) {
      await release().catch(() => {})
      throw error
    }
  } catch (error) {
    console.error("[newsletter] send failed:", error)
    return NextResponse.json({ error: "Could not send newsletter" }, { status: 500 })
  }
}
