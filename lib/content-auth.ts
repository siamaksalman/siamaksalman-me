import { timingSafeEqual } from "node:crypto"

import { NextResponse } from "next/server"

import { verifyApiKey } from "@/lib/api-keys"
import { getSession, type AdminUser } from "@/lib/auth"

const AUTH_HEADER = "authorization"
const API_KEY_HEADER = "x-blog-api-key"

export type ContentAccess =
  | { kind: "session"; user: AdminUser }
  | { kind: "api-key"; user: AdminUser }

const API_KEY_USER: AdminUser = { id: "blog-api", username: "blog-api" }

function parseBearerToken(value: string | null) {
  if (!value) return null
  const match = value.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function secureEquals(left: string, right: string) {
  const leftBytes = Buffer.from(left)
  const rightBytes = Buffer.from(right)

  if (leftBytes.length !== rightBytes.length) {
    return false
  }

  return timingSafeEqual(leftBytes, rightBytes)
}

// API keys only (no session cookie). Used directly by /api/mcp.
export async function requireApiKeyAccess(request: Request): Promise<ContentAccess | null> {
  const presentedKey = (request.headers.get(API_KEY_HEADER) || parseBearerToken(request.headers.get(AUTH_HEADER)))?.trim()
  if (!presentedKey) {
    return null
  }

  try {
    if (await verifyApiKey(presentedKey)) {
      return { kind: "api-key", user: API_KEY_USER }
    }
  } catch (error) {
    // Table missing or DB down: panel keys fail closed, legacy key below still works.
    console.error("[v0] API key verification failed:", error)
  }

  const legacyKey = process.env.BLOG_WRITE_API_KEY?.trim()
  if (legacyKey && secureEquals(presentedKey, legacyKey)) {
    return { kind: "api-key", user: API_KEY_USER }
  }

  return null
}

export async function requireContentAccess(request: Request): Promise<ContentAccess | null> {
  const session = await getSession()
  if (session) {
    return { kind: "session", user: session }
  }

  return requireApiKeyAccess(request)
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 })
}

export function serviceUnavailable(message: string) {
  return NextResponse.json({ error: message }, { status: 503 })
}
