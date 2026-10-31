import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ sql: vi.fn() }))
vi.mock("@/lib/projects", async () => {
  const actual = await vi.importActual<typeof import("@/lib/projects")>("@/lib/projects")
  return { ...actual, listProjects: vi.fn(), getProjectById: vi.fn(), createProject: vi.fn(), updateProject: vi.fn() }
})

import {
  createProjectTool,
  getProjectTool,
  listProjectsTool,
  registerProjectTools,
  updateProjectTool,
} from "@/lib/mcp/project-tools"
import { createProject, getProjectById, listProjects, updateProject } from "@/lib/projects"

const UUID = "123e4567-e89b-12d3-a456-426614174000"
const textOf = (result: { content: { text: string }[] }) => result.content[0].text
const project = { id: UUID, name: "P", slug: "p", published: false }

beforeEach(() => {
  vi.mocked(listProjects).mockReset()
  vi.mocked(getProjectById).mockReset()
  vi.mocked(createProject).mockReset()
  vi.mocked(updateProject).mockReset()
})

describe("registerProjectTools", () => {
  it("registers exactly the 4 tools and none can delete", () => {
    const names: string[] = []
    registerProjectTools({ registerTool: vi.fn((name: string) => void names.push(name)) } as never)
    expect(names.sort()).toEqual(["create_project", "get_project", "list_projects", "update_project"])
    expect(names.some((n) => /delete/.test(n))).toBe(false)
  })
})

describe("project tools", () => {
  it("update_project with no fields is an error", async () => {
    const result = await updateProjectTool({ id: UUID })
    expect(result.isError).toBe(true)
    expect(updateProject).not.toHaveBeenCalled()
  })

  it("update_project reports slug_taken", async () => {
    vi.mocked(updateProject).mockResolvedValue("slug_taken")
    const result = await updateProjectTool({ id: UUID, slug: "x" })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toContain("Slug already in use")
  })

  it("update_project reports not found", async () => {
    vi.mocked(updateProject).mockResolvedValue(null)
    const result = await updateProjectTool({ id: UUID, name: "n" })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toBe(`Project not found: ${UUID}`)
  })

  it("update_project returns the updated project", async () => {
    vi.mocked(updateProject).mockResolvedValue(project as never)
    expect(JSON.parse(textOf(await updateProjectTool({ id: UUID, name: "P" })))).toEqual(project)
    expect(updateProject).toHaveBeenCalledWith(UUID, { name: "P" })
  })

  it("get_project reports not found", async () => {
    vi.mocked(getProjectById).mockResolvedValue(null)
    const result = await getProjectTool({ id: UUID })
    expect(result.isError).toBe(true)
    expect(textOf(result)).toBe(`Project not found: ${UUID}`)
  })

  it("list_projects passes the published filter", async () => {
    vi.mocked(listProjects).mockResolvedValue([project] as never)
    expect(JSON.parse(textOf(await listProjectsTool({ published: true })))).toEqual([project])
    expect(listProjects).toHaveBeenCalledWith({ published: true })
  })

  it("create_project returns the created project as JSON", async () => {
    vi.mocked(createProject).mockResolvedValue(project as never)
    const input = { name: "P", description: "d", url: "https://x.com", published: false }
    expect(JSON.parse(textOf(await createProjectTool(input)))).toEqual(project)
    expect(createProject).toHaveBeenCalledWith(input)
  })
})
