import { timingSafeEqual } from "node:crypto"

import { NextResponse } from "next/server"

import { getSession, type AdminUser } from "@/lib/auth"

const BLOG_WRITE_API_KEY = process.env.BLOG_WRITE_API_KEY?.trim()
const AUTH_HEADER = "authorization"
const API_KEY_HEADER = "x-blog-api-key"

export type ContentAccess =
  | { kind: "session"; user: AdminUser }
  | { kind: "api-key"; user: AdminUser }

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

export async function requireContentAccess(request: Request): Promise<ContentAccess | null> {
  const session = await getSession()
  if (session) {
    return { kind: "session", user: session }
  }

  const presentedKey = request.headers.get(API_KEY_HEADER) || parseBearerToken(request.headers.get(AUTH_HEADER))
  if (!BLOG_WRITE_API_KEY || !presentedKey) {
    return null
  }

  if (!secureEquals(presentedKey, BLOG_WRITE_API_KEY)) {
    return null
  }

  return { kind: "api-key", user: { id: "blog-api", username: "blog-api" } }
}

export function unauthorized(message = "Unauthorized") {
  return NextResponse.json({ error: message }, { status: 401 })
}

export function serviceUnavailable(message: string) {
  return NextResponse.json({ error: message }, { status: 503 })
}
