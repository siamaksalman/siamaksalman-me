import { type NextRequest, NextResponse } from "next/server"
import { getSession, getAdminUser, verifyPassword, updateAdminCredentials, createSession } from "@/lib/auth"

export async function POST(request: NextRequest) {
  try {
    const session = await getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { currentPassword, newUsername, newPassword } = await request.json()

    if (!currentPassword) {
      return NextResponse.json({ error: "Current password is required" }, { status: 400 })
    }

    if (!newUsername || !newPassword) {
      return NextResponse.json({ error: "New username and password are required" }, { status: 400 })
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters" }, { status: 400 })
    }

    const user = await getAdminUser(session.username)
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const isValid = await verifyPassword(currentPassword, user.password_hash)
    if (!isValid) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 401 })
    }

    const success = await updateAdminCredentials(session.username, newUsername, newPassword)

    if (!success) {
      return NextResponse.json({ error: "Failed to update credentials" }, { status: 500 })
    }

    await createSession({ id: user.id, username: newUsername })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Change credentials error:", error)
    return NextResponse.json({ error: "An error occurred while updating credentials" }, { status: 500 })
  }
}
