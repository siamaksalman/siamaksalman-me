import { NextResponse } from "next/server"
import { z } from "zod"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { deleteProject, getProjectById, updateProject, updateProjectSchema } from "@/lib/projects"

type RouteContext = { params: Promise<{ id: string }> }

const idSchema = z.string().uuid()
const notFound = () => NextResponse.json({ error: "Project not found" }, { status: 404 })

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const id = idSchema.safeParse((await params).id)
    if (!id.success) return notFound()

    const project = await getProjectById(id.data)
    if (!project) return notFound()
    return NextResponse.json(project)
  } catch (error) {
    console.error("[v0] Error fetching project:", error)
    return NextResponse.json({ error: "Failed to fetch project" }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const id = idSchema.safeParse((await params).id)
    if (!id.success) return notFound()

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body", issues: [] }, { status: 400 })
    }

    const parsed = updateProjectSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid project", issues: parsed.error.issues }, { status: 400 })
    }

    const result = await updateProject(id.data, parsed.data)
    if (result === "slug_taken") {
      return NextResponse.json({ error: "Slug already in use" }, { status: 409 })
    }
    if (!result) return notFound()
    return NextResponse.json(result)
  } catch (error) {
    console.error("[v0] Error updating project:", error)
    return NextResponse.json({ error: "Failed to update project" }, { status: 500 })
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()
    // Deletion is admin-panel only: API keys (also used by MCP clients) may create,
    // edit and unpublish projects, but not delete them.
    if (access.kind !== "session") {
      return NextResponse.json({ error: "Deleting projects requires an admin session" }, { status: 403 })
    }

    const id = idSchema.safeParse((await params).id)
    if (!id.success) return notFound()

    const deleted = await deleteProject(id.data)
    if (!deleted) return notFound()
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[v0] Error deleting project:", error)
    return NextResponse.json({ error: "Failed to delete project" }, { status: 500 })
  }
}
