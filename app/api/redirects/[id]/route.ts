import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { normalizeSourcePath, validateRedirectInput } from "@/lib/redirects"
import { deleteRedirect, findRedirectConflict, updateRedirect } from "@/lib/redirects-db"

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const { id } = await params
    const body = await request.json().catch(() => null)
    const parsed = validateRedirectInput(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    if (parsed.value.enabled) {
      const { source_path: source, destination } = parsed.value
      const destPath = destination.startsWith("/") ? normalizeSourcePath(destination) : null
      const conflict = await findRedirectConflict(source, destPath, id, parsed.value.match_prefix)
      if (conflict) return NextResponse.json({ error: conflict }, { status: 400 })
    }

    const row = await updateRedirect(id, parsed.value)
    if (!row) return NextResponse.json({ error: "Redirect not found" }, { status: 404 })
    return NextResponse.json(row)
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") {
      return NextResponse.json({ error: "A redirect for this source already exists" }, { status: 409 })
    }
    console.error("Error updating redirect:", error)
    return NextResponse.json({ error: "Failed to update redirect" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const { id } = await params
    const deleted = await deleteRedirect(id)
    if (!deleted) return NextResponse.json({ error: "Redirect not found" }, { status: 404 })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Error deleting redirect:", error)
    return NextResponse.json({ error: "Failed to delete redirect" }, { status: 500 })
  }
}
