import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"

import { fail, ok, safe, type ToolResult } from "@/lib/mcp/tools"
import {
  createProject,
  createProjectSchema,
  getProjectById,
  listProjects,
  updateProject,
  updateProjectSchema,
} from "@/lib/projects"

export const listProjectsShape = {
  published: z.boolean().optional().describe("Filter by published state; omit for all projects"),
}

export const getProjectShape = {
  id: z.string().uuid().describe("Project ID (from list_projects or create_project)"),
}

export const createProjectShape = {
  ...createProjectSchema.shape,
  published: z.boolean().default(false).describe("Publish immediately. Defaults to false (draft)."),
}

export const updateProjectShape = {
  id: z.string().uuid().describe("Project ID"),
  ...updateProjectSchema.shape,
}

export async function listProjectsTool(args: z.infer<z.ZodObject<typeof listProjectsShape>>): Promise<ToolResult> {
  return ok(await listProjects(args.published === undefined ? {} : { published: args.published }))
}

export async function getProjectTool(args: z.infer<z.ZodObject<typeof getProjectShape>>): Promise<ToolResult> {
  const project = await getProjectById(args.id)
  if (!project) return fail(`Project not found: ${args.id}`)
  return ok(project)
}

export async function createProjectTool(args: z.infer<z.ZodObject<typeof createProjectShape>>): Promise<ToolResult> {
  return ok(await createProject(args))
}

export async function updateProjectTool(args: z.infer<z.ZodObject<typeof updateProjectShape>>): Promise<ToolResult> {
  const { id, ...patch } = args
  if (Object.values(patch).every((value) => value === undefined)) {
    return fail(`Provide at least one of: ${Object.keys(updateProjectSchema.shape).join(", ")}`)
  }
  const result = await updateProject(id, patch)
  if (result === "slug_taken") return fail(`Slug already in use by another project: ${patch.slug}`)
  if (!result) return fail(`Project not found: ${id}`)
  return ok(result)
}

export function registerProjectTools(server: McpServer) {
  server.registerTool(
    "list_projects",
    {
      description: "List portfolio projects, optionally filtered by published state.",
      inputSchema: z.object(listProjectsShape),
    },
    safe("list_projects", listProjectsTool),
  )
  server.registerTool(
    "get_project",
    {
      description: "Get one project in full. Use before editing.",
      inputSchema: z.object(getProjectShape),
    },
    safe("get_project", getProjectTool),
  )
  server.registerTool(
    "create_project",
    {
      description:
        "Create a portfolio project (draft by default). Write a one-line tagline, a Markdown description of what it is, who it's for and what makes it notable, and SEO fields: seo_title (<60 chars), seo_description (<160 chars), 3-10 seo_keywords.",
      inputSchema: z.object(createProjectShape),
    },
    safe("create_project", createProjectTool),
  )
  server.registerTool(
    "update_project",
    {
      description:
        "Update fields of a project (only the fields you pass change). Set published=false to unpublish. Projects cannot be deleted via MCP.",
      inputSchema: z.object(updateProjectShape),
    },
    safe("update_project", updateProjectTool),
  )
}
