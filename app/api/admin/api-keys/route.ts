import { NextResponse } from "next/server"

import { createApiKey, listApiKeys } from "@/lib/api-keys"
import { getSession } from "@/lib/auth"

const MAX_NAME_LENGTH = 80

function unauthorized() {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
}

export async function GET() {
  const session = await getSession()
  if (!session) return unauthorized()

  try {
    return NextResponse.json(await listApiKeys())
  } catch (error) {
    console.error("[v0] Error listing API keys:", error)
    return NextResponse.json({ error: "Failed to load API keys" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const session = await getSession()
  if (!session) return unauthorized()

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  const name = typeof (body as { name?: unknown })?.name === "string" ? (body as { name: string }).name.trim() : ""
  if (!name || name.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ error: `Name is required (max ${MAX_NAME_LENGTH} characters)` }, { status: 400 })
  }

  try {
    const { key, record } = await createApiKey(name)
    return NextResponse.json({ key, record }, { status: 201, headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    console.error("[v0] Error creating API key:", error)
    return NextResponse.json({ error: "Failed to create API key" }, { status: 500 })
  }
}
