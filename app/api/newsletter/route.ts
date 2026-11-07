import { NextResponse } from "next/server"
import { normalizeEmail, subscribeEmail } from "@/lib/newsletter"
import { clientKey, hitRateLimit } from "@/lib/rate-limit"
import { getSiteUrl } from "@/lib/site"

const MAX_BODY_BYTES = 2048
const IP_LIMIT = { max: 5, windowSeconds: 600 }
const GLOBAL_LIMIT = { max: 300, windowSeconds: 3600 }

function isAllowedOrigin(request: Request) {
  const origin = request.headers.get("origin")
  // Browsers always send Origin on cross-site POSTs; its absence means a non-browser client.
  if (!origin) return true
  const allowed = new Set([new URL(request.url).origin])
  try {
    allowed.add(new URL(getSiteUrl()).origin)
  } catch {}
  return allowed.has(origin)
}

export async function POST(request: Request) {
  // application/json cannot be sent cross-site without a CORS preflight, which we never grant.
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ error: "Unsupported content type" }, { status: 415 })
  }
  if (!isAllowedOrigin(request)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  }

  const declared = Number(request.headers.get("content-length"))
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
    return NextResponse.json({ error: "Request too large" }, { status: 413 })
  }

  try {
    // Check the per-client limit first so a blocked client cannot burn the global budget.
    const perClient = await hitRateLimit(`newsletter:ip:${clientKey(request)}`, IP_LIMIT.max, IP_LIMIT.windowSeconds)
    const global = perClient.allowed
      ? await hitRateLimit("newsletter:global", GLOBAL_LIMIT.max, GLOBAL_LIMIT.windowSeconds)
      : null
    const blocked = !perClient.allowed ? perClient : global && !global.allowed ? global : null
    if (blocked) {
      return NextResponse.json(
        { error: "Too many attempts, please try again later" },
        { status: 429, headers: { "Retry-After": String(blocked.retryAfter) } },
      )
    }

    // Read at most MAX_BODY_BYTES even if Content-Length lied or was absent (chunked).
    const text = await request.text()
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
      return NextResponse.json({ error: "Request too large" }, { status: 413 })
    }

    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    }

    const { email: rawEmail, website } = (body ?? {}) as { email?: unknown; website?: unknown }

    // Honeypot: real users never fill the hidden "website" field.
    if (typeof website === "string" && website.trim()) {
      return NextResponse.json({ ok: true })
    }

    const email = normalizeEmail(rawEmail)
    if (!email) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 })
    }

    // Same response whether or not the address was already subscribed (no enumeration).
    await subscribeEmail(email)
    return NextResponse.json({ ok: true })
  } catch (error) {
    console.error("[newsletter] subscribe failed:", error)
    return NextResponse.json({ error: "Could not subscribe, please try again" }, { status: 500 })
  }
}
