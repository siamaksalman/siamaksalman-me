import { NextResponse } from "next/server"

import { getSession } from "@/lib/auth"
import { revokeConnection } from "@/lib/oauth-connections"

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const { id } = await params
  if (!UUID_PATTERN.test(id)) {
    return NextResponse.json({ error: "Invalid connection id" }, { status: 400 })
  }

  try {
    const revoked = await revokeConnection(id)
    if (!revoked) {
      return NextResponse.json({ error: "Connection not found or already revoked" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error revoking OAuth connection:", error)
    return NextResponse.json({ error: "Failed to revoke connection" }, { status: 500 })
  }
}
