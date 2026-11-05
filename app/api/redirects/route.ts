import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { validateRedirectInput } from "@/lib/redirects"
import { createRedirect, listRedirects } from "@/lib/redirects-db"

export async function GET(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    return NextResponse.json(await listRedirects())
  } catch (error) {
    console.error("Error fetching redirects:", error)
    return NextResponse.json({ error: "Failed to fetch redirects" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const body = await request.json().catch(() => null)
    const parsed = validateRedirectInput(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const row = await createRedirect(parsed.value)
    return NextResponse.json(row, { status: 201 })
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") {
      return NextResponse.json({ error: "A redirect for this source already exists" }, { status: 409 })
    }
    console.error("Error creating redirect:", error)
    return NextResponse.json({ error: "Failed to create redirect" }, { status: 500 })
  }
}
