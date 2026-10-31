import { NextResponse } from "next/server"

import { getSession } from "@/lib/auth"
import { listConnections } from "@/lib/oauth-connections"

export async function GET() {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    return NextResponse.json(await listConnections())
  } catch (error) {
    console.error("[v0] Error listing OAuth connections:", error)
    return NextResponse.json({ error: "Failed to load connected apps" }, { status: 500 })
  }
}
