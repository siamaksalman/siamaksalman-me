import { z } from "zod"
import { sql } from "@/lib/db"
import { createUniqueSlug, slugifyPostTitle } from "@/lib/posts"
import type { Project } from "@/lib/types"

export { projectSummary } from "@/lib/project-summary"

export const httpUrl = z
  .string()
  .trim()
  .regex(/^https?:\/\//i, "must start with http:// or https://")
  .url()

export const projectFields = {
  name: z.string().trim().min(1).max(120),
  tagline: z.string().trim().max(200).optional(),
  // Not trimmed (leading indentation is meaningful in Markdown), but must not be blank.
  description: z.string().refine((s) => s.trim().length > 0, { message: "description is required" }),
  url: httpUrl,
  image_url: httpUrl.nullable().optional(),
  repo_url: httpUrl.nullable().optional(),
  sort_order: z.number().int().optional(),
  published: z.boolean().optional(),
  slug: z
    .string()
    .trim()
    .min(1)
    .refine((s) => slugifyPostTitle(s, "") !== "", { message: "slug must contain letters or numbers" })
    .optional(),
  seo_title: z.string().max(60).nullable().optional(),
  seo_description: z.string().max(160).nullable().optional(),
  seo_keywords: z.array(z.string()).max(10).nullable().optional(),
}

export const createProjectSchema = z.object(projectFields)
export const updateProjectSchema = z.object(projectFields).partial()

export type CreateProjectInput = z.infer<typeof createProjectSchema>
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>

async function projectSlugExists(slug: string) {
  const rows = await sql`SELECT 1 FROM projects WHERE slug = ${slug} LIMIT 1`
  return rows.length > 0
}

export async function listProjects(opts: { published?: boolean } = {}): Promise<Project[]> {
  const rows =
    opts.published === undefined
      ? await sql`SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC`
      : await sql`
          SELECT * FROM projects
          WHERE published = ${opts.published}
          ORDER BY sort_order ASC, created_at DESC
        `
  return rows as Project[]
}

export async function getProjectById(id: string): Promise<Project | null> {
  const rows = await sql`SELECT * FROM projects WHERE id = ${id} LIMIT 1`
  return (rows[0] as Project | undefined) ?? null
}

export async function getPublishedProjectBySlug(slug: string): Promise<Project | null> {
  const rows = await sql`SELECT * FROM projects WHERE slug = ${slug} AND published = true LIMIT 1`
  return (rows[0] as Project | undefined) ?? null
}

export async function createProject(input: CreateProjectInput): Promise<Project> {
  const slug = await createUniqueSlug(input.name, input.slug, projectSlugExists, "project")
  const [row] = await sql`
    INSERT INTO projects (name, slug, tagline, description, url, image_url, repo_url, sort_order, published, seo_title, seo_description, seo_keywords)
    VALUES (
      ${input.name.trim()}, ${slug}, ${input.tagline?.trim() ?? ""}, ${input.description}, ${input.url},
      ${input.image_url ?? null}, ${input.repo_url ?? null}, ${input.sort_order ?? 0}, ${input.published ?? false},
      ${input.seo_title?.trim() || null}, ${input.seo_description?.trim() || null}, ${input.seo_keywords ?? null}
    )
    RETURNING *
  `
  return row as Project
}

function definedKeysOf<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>
}

export async function updateProject(
  id: string,
  patch: UpdateProjectInput,
): Promise<Project | null | "slug_taken"> {
  const current = await getProjectById(id)
  if (!current) return null

  const merged = { ...current, ...definedKeysOf(patch) } as Project

  merged.seo_title = merged.seo_title?.trim() || null
  merged.seo_description = merged.seo_description?.trim() || null

  if (patch.slug !== undefined && patch.slug !== current.slug) {
    const slug = slugifyPostTitle(patch.slug, "")
    if (!slug) return "slug_taken"
    const rows = await sql`SELECT 1 FROM projects WHERE slug = ${slug} AND id <> ${id} LIMIT 1`
    if (rows.length > 0) return "slug_taken"
    merged.slug = slug
  }

  const [row] = await sql`
    UPDATE projects SET
      name = ${merged.name},
      slug = ${merged.slug},
      tagline = ${merged.tagline},
      description = ${merged.description},
      url = ${merged.url},
      image_url = ${merged.image_url},
      repo_url = ${merged.repo_url},
      sort_order = ${merged.sort_order},
      published = ${merged.published},
      seo_title = ${merged.seo_title},
      seo_description = ${merged.seo_description},
      seo_keywords = ${merged.seo_keywords},
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *
  `
  return (row as Project | undefined) ?? null
}

export async function deleteProject(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM projects WHERE id = ${id} RETURNING id`
  return rows.length > 0
}
