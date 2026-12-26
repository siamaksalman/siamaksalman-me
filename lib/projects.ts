import { sql } from "@/lib/db"
import type { Project } from "@/lib/types"

export { projectSummary } from "@/lib/project-summary"

export async function listProjects(opts: { published?: boolean } = {}): Promise<Project[]> {
  const rows =
    opts.published === undefined
      ? await sql`SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC`
      : await sql`
          SELECT * FROM projects
          WHERE published = ${Number(opts.published)}
          ORDER BY sort_order ASC, created_at DESC
        `
  return rows as Project[]
}

export async function getPublishedProjectBySlug(slug: string): Promise<Project | null> {
  const rows = await sql`SELECT * FROM projects WHERE slug = ${slug} AND published = true LIMIT 1`
  return (rows[0] as Project | undefined) ?? null
}
