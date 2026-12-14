import { sql } from "@/lib/db"
import { signToken } from "@/lib/newsletter-token"
import { getSiteUrl } from "@/lib/site"

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

// Minimal HTML escaping for interpolating untrusted strings into route-rendered HTML.
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !EMAIL_RE.test(email)) return null
  return email
}

// Idempotent: re-subscribing an existing address is a no-op (and re-activates it).
export async function subscribeEmail(email: string) {
  await sql`
    INSERT INTO newsletter_subscribers (email)
    VALUES (${email})
    ON CONFLICT (email) DO UPDATE SET unsubscribed_at = NULL
  `
}

// Token-confirmed opt-in. The table has subscribed_at/unsubscribed_at only; a row that
// still has subscribed_at IS NULL is the "double opt-in pending" state, so confirming
// stamps it. Already-subscribed addresses stay untouched (idempotent).
export async function confirmEmail(email: string) {
  await sql`
    UPDATE newsletter_subscribers
    SET subscribed_at = COALESCE(subscribed_at, now()), unsubscribed_at = NULL
    WHERE email = ${email}
  `
}

// One-click unsubscribe: keeps the row so the address is never re-imported by accident.
export async function unsubscribeEmail(email: string) {
  await sql`
    UPDATE newsletter_subscribers
    SET unsubscribed_at = now()
    WHERE email = ${email}
  `
}

// Every subscriber eligible for a sends-out: has opted in and not unsubscribed.
export async function listActiveSubscribers(): Promise<string[]> {
  const rows = (await sql`
    SELECT email FROM newsletter_subscribers
    WHERE subscribed_at IS NOT NULL AND unsubscribed_at IS NULL
    ORDER BY subscribed_at ASC
  `) as { email: string }[]
  return rows.map((row) => row.email)
}

// Escape for HTML text nodes and attribute values. Numeric entities (&#60;) so the
// output is safe in both HTML and the plain-text fallbacks we reuse it for.
function escapePost(value: string): string {
  return value
    .replace(/&/g, "&#38;")
    .replace(/</g, "&#60;")
    .replace(/>/g, "&#62;")
    .replace(/"/g, "&#34;")
    .replace(/'/g, "&#39;")
}

// Build one email per recipient for a post: short excerpt + canonical link, each with a
// personalized one-click unsubscribe footer (RFC 8058 List-Unsubscribe headers).
export async function sendPost(
  post: { title: string; slug: string; excerpt?: string | null },
  recipients: string[],
): Promise<{ sent: number; failed: number }> {
  const { sendEmails } = await import("@/lib/email")
  const base = getSiteUrl()
  const href = `${base}/posts/${post.slug}/`
  const title = escapePost(post.title)
  const excerpt = post.excerpt ? escapePost(post.excerpt) : ""
  const messages = recipients.map((to) => {
    const token = signToken("unsubscribe", to)
    const unsubLink = `${base}/api/newsletter/unsubscribe?e=${encodeURIComponent(to)}&t=${token}`
    return {
      to,
      subject: title,
      html:
        `<h2>${title}</h2><p>${excerpt}</p><p><a href="${href}">Read the post</a></p>` +
        `<p style="font-size:12px;color:#666">Don't want these emails? <a href="${unsubLink}">Unsubscribe</a>.</p>`,
      text: `${post.excerpt ?? ""}\n\n${href}\n\nUnsubscribe: ${unsubLink}`,
      headers: {
        "List-Unsubscribe": `<${unsubLink}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    }
  })
  return sendEmails(messages)
}
