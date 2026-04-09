import { type NextRequest, NextResponse } from "next/server"
import { neon } from "@neondatabase/serverless"
import { hashPassword } from "@/lib/auth"

const sql = neon(process.env.DATABASE_URL!)

export async function POST(request: NextRequest) {
  try {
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

    const normalizedAnswer = recoveryAnswer.toLowerCase().trim()
    const [passwordHash, recoveryAnswerHash] = await Promise.all([
      hashPassword("admin123"),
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
      user: result[0],
    })
  } catch (error) {
    console.error("[v0] Setup error:", error)
    return NextResponse.json(
      {
        error: "Failed to create admin user",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
