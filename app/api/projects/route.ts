import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { parseAdminListQuery } from "@/lib/admin-list-utils"
import { listProjectsPage } from "@/lib/admin-lists"
import { createProject, createProjectSchema, listProjects } from "@/lib/projects"

export async function GET(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    const query = parseAdminListQuery(new URL(request.url).searchParams)
    if (query && "error" in query) return NextResponse.json({ error: query.error }, { status: 400 })
    if (query) return NextResponse.json(await listProjectsPage(query))

    const projects = await listProjects()
    return NextResponse.json(projects)
  } catch (error) {
    console.error("[v0] Error fetching projects:", error)
    return NextResponse.json({ error: "Failed to fetch projects" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) return unauthorized()

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body", issues: [] }, { status: 400 })
    }

    const parsed = createProjectSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid project", issues: parsed.error.issues }, { status: 400 })
    }

    const project = await createProject(parsed.data)
    return NextResponse.json(project, { status: 201 })
  } catch (error) {
    console.error("[v0] Error creating project:", error)
    return NextResponse.json({ error: "Failed to create project" }, { status: 500 })
  }
}
