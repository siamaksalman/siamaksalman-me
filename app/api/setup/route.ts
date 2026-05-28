import { randomBytes, timingSafeEqual } from "node:crypto"

import { type NextRequest, NextResponse } from "next/server"
import { neon } from "@neondatabase/serverless"
import { hashPassword } from "@/lib/auth"

const sql = neon(process.env.DATABASE_URL!)
const SETUP_WRITE_TOKEN = process.env.SETUP_WRITE_TOKEN?.trim()

function extractBearerToken(value: string | null) {
  if (!value) return null
  const match = value.match(/^Bearer\s+(.+)$/i)
  return match?.[1]?.trim() || null
}

function isSetupAuthorized(request: NextRequest) {
  if (process.env.NODE_ENV !== "production") return true
  if (!SETUP_WRITE_TOKEN) return false

  const presented = request.headers.get("x-setup-token") || extractBearerToken(request.headers.get("authorization"))
  if (!presented) return false

  const presentedBytes = Buffer.from(presented)
  const expectedBytes = Buffer.from(SETUP_WRITE_TOKEN)
  if (presentedBytes.length !== expectedBytes.length) return false

  return timingSafeEqual(presentedBytes, expectedBytes)
}

export async function POST(request: NextRequest) {
  try {
    if (!isSetupAuthorized(request)) {
      return NextResponse.json(
        { error: "Unauthorized setup request" },
        { status: 401 },
      )
    }

    const body = await request.json()
    const { recoveryQuestion, recoveryAnswer } = body

    if (!recoveryQuestion?.trim() || !recoveryAnswer?.trim()) {
      return NextResponse.json(
        { error: "Recovery question and answer are required" },
        { status: 400 },
      )
    }

    const existing = await sql`SELECT id, setup_locked FROM admin_users WHERE username = 'admin' LIMIT 1`

    if (existing.length > 0) {
      if (existing[0].setup_locked) {
        return NextResponse.json(
          { error: "Setup is locked. Admin credentials have been customized." },
          { status: 403 },
        )
      }
      return NextResponse.json(
        { error: "Admin already exists. Use settings to change credentials." },
        { status: 409 },
      )
    }

    const temporaryPassword = process.env.ADMIN_INITIAL_PASSWORD?.trim() || randomBytes(18).toString("base64url")
    const normalizedAnswer = recoveryAnswer.toLowerCase().trim()
    const [passwordHash, recoveryAnswerHash] = await Promise.all([
      hashPassword(temporaryPassword),
      hashPassword(normalizedAnswer),
    ])

    const result = await sql`
      INSERT INTO admin_users (username, password_hash, setup_locked, recovery_question, recovery_answer_hash)
      VALUES ('admin', ${passwordHash}, false, ${recoveryQuestion.trim()}, ${recoveryAnswerHash})
      RETURNING id, username, created_at
    `

    console.log("[v0] Admin user created:", result[0])

    return NextResponse.json({
      success: true,
      message: "Default admin user created successfully",
      temporaryPassword,
      user: result[0],
    })
  } catch (error) {
    console.error("[v0] Setup error:", error)
    return NextResponse.json(
      {
        error: "Failed to create admin user",
      },
      { status: 500 },
    )
  }
}
