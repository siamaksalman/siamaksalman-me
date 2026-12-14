import { escapeHtml, normalizeEmail } from "@/lib/newsletter"
import { verifyToken, type NewsletterAction } from "@/lib/newsletter-token"

function page(status: number, heading: string, body: string, form?: { label: string }) {
  const button = form
    ? `<form method="post"><button style="padding:10px 20px;background:#111;color:#fff;border:0;font:inherit;cursor:pointer">${escapeHtml(form.label)}</button></form>`
    : ""
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(heading)}</title></head><body style="font-family:Georgia,serif;max-width:480px;margin:15vh auto;padding:0 24px;line-height:1.6"><h1 style="font-size:22px">${escapeHtml(heading)}</h1><p>${body}</p>${button}</body></html>`
  return new Response(html, {
    status,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "referrer-policy": "no-referrer",
      "x-robots-tag": "noindex",
    },
  })
}

function readLink(request: Request, action: NewsletterAction) {
  const params = new URL(request.url).searchParams
  const email = normalizeEmail(params.get("e"))
  const token = params.get("t") ?? ""
  if (!email || !token) return null
  try {
    return verifyToken(action, email, token) ? email : null
  } catch (error) {
    console.error("[newsletter] token check failed:", error)
    return null
  }
}

const COPY = {
  confirm: { ask: "Confirm your subscription", button: "Confirm subscription", done: "You're subscribed. Thanks!" },
  unsubscribe: { ask: "Unsubscribe", button: "Unsubscribe", done: "You've been unsubscribed and won't get any more emails." },
} as const

// GET shows a button (so mail scanners that prefetch links can't confirm/unsubscribe anyone);
// POST performs the change and doubles as the RFC 8058 one-click unsubscribe endpoint.
export function actionHandlers(action: NewsletterAction, apply: (email: string) => Promise<unknown>) {
  const copy = COPY[action]
  const invalid = () => page(400, "Link not valid", "This link is invalid or incomplete.")

  return {
    GET(request: Request) {
      const email = readLink(request, action)
      if (!email) return invalid()
      return page(200, copy.ask, escapeHtml(email), { label: copy.button })
    },
    async POST(request: Request) {
      const email = readLink(request, action)
      if (!email) return invalid()
      try {
        await apply(email)
      } catch (error) {
        console.error(`[newsletter] ${action} failed:`, error)
        return page(500, "Something went wrong", "Please try again in a moment.")
      }
      return page(200, "Done", copy.done)
    },
  }
}
