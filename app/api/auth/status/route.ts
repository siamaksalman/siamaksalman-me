import { NextResponse } from "next/server"
import { getSession, getAdminStatus } from "@/lib/auth"

export async function GET() {
  try {
    const session = await getSession()

    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const status = await getAdminStatus()

    return NextResponse.json({
      setupLocked: status?.setupLocked ?? false,
    })
  } catch (error) {
    console.error("[v0] Status error:", error)
    return NextResponse.json({ error: "Failed to fetch status" }, { status: 500 })
  }
}
