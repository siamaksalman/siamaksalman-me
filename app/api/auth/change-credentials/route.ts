import { type NextRequest, NextResponse } from "next/server"
import { getSession, updateAdminCredentials, createSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { newUsername, newPassword } = await request.json()

    if (!newUsername || !newPassword) {
      return NextResponse.json({ error: "New username and password are required" }, { status: 400 })
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }

    const success = await updateAdminCredentials(session.username, newUsername, newPassword)

    if (!success) {
      return NextResponse.json({ error: "Failed to update credentials" }, { status: 500 })
    }

    // Create new session with updated username
    await createSession({ id: session.id, username: newUsername })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Change credentials error:", error)
    return NextResponse.json({ error: "An error occurred while updating credentials" }, { status: 500 })
  }
}
