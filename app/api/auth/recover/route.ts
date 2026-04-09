import { type NextRequest, NextResponse } from "next/server"
import { getRecoveryQuestion, verifyRecoveryAnswer, hashPassword, createSession } from "@/lib/auth"
import { neon } from "@neondatabase/serverless"

const sql = neon(process.env.DATABASE_URL!)

export async function GET() {
  try {
    const question = await getRecoveryQuestion()

    if (!question) {
      return NextResponse.json({ error: "No recovery question has been set up" }, { status: 404 })
    }

    return NextResponse.json({ recoveryQuestion: question })
  } catch (error) {
    console.error("[v0] Recovery GET error:", error)
    return NextResponse.json({ error: "Failed to fetch recovery question" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { answer, newPassword } = await request.json()

    if (!answer?.trim()) {
      return NextResponse.json({ error: "Recovery answer is required" }, { status: 400 })
    }

    if (!newPassword || newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }

    const result = await verifyRecoveryAnswer(answer)

    if (!result) {
      return NextResponse.json({ error: "No recovery question has been set up" }, { status: 404 })
    }

    if (!result.valid) {
      return NextResponse.json({ error: "Incorrect recovery answer" }, { status: 401 })
    }

    // Reset password — setup_locked stays true
    const passwordHash = await hashPassword(newPassword)
    await sql`
      UPDATE admin_users
      SET password_hash = ${passwordHash},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${result.user.id}
    `

    await createSession(result.user)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Recovery POST error:", error)
    return NextResponse.json({ error: "Recovery failed" }, { status: 500 })
  }
}
