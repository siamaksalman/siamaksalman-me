import { sql } from "@/lib/db"
import { BOOKING_URL, FAQ_PAIRS, IDENTITY_PROFILES } from "@/lib/home-seo"
import { AUTHOR_NAME, getSiteUrl, SITE_DESCRIPTION } from "@/lib/site"

// llms.txt (https://llmstxt.org): a plain-markdown map of the site for AI agents and answer engines.

export interface LlmsPost {
  title: string
  slug: string
  excerpt: string | null
  seo_description: string | null
  content: string
  created_at: string
}

export interface LlmsProject {
  name: string
  slug: string
  // The projects table has no `summary` column; tagline is the one-line description.
  summary: string | null
}

export const LLMS_CACHE_CONTROL = "public, s-maxage=3600, stale-while-revalidate=86400"

export async function loadLlmsPosts(): Promise<LlmsPost[]> {
  if (!process.env.DATABASE_URL) return []
  return (await sql`
    SELECT title, slug, excerpt, seo_description, content, created_at
    FROM posts
    WHERE published = true
    ORDER BY created_at DESC
  `) as LlmsPost[]
}

export async function loadLlmsProjects(): Promise<LlmsProject[]> {
  if (!process.env.DATABASE_URL) return []
  return (await sql`
    SELECT name, slug, tagline AS summary
    FROM projects
    WHERE published = true
    ORDER BY sort_order ASC, created_at DESC
  `) as LlmsProject[]
}

const oneLine = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim()

function dateOnly(value: string) {
  return new Date(value).toISOString().slice(0, 10)
}

function header(baseUrl: string) {
  return [
    `# ${AUTHOR_NAME}`,
    "",
    `> ${SITE_DESCRIPTION}`,
    "",
    `${AUTHOR_NAME} is a Fractional CTO and writer. He helps engineering teams adopt AI-native workflows (coding agents, software factories, verification and review gates, parallel agent workflows) and writes about AI coding agents and technical leadership.`,
    "",
    `Book a 15-minute call: ${BOOKING_URL}`,
    `Profiles: ${IDENTITY_PROFILES.join(", ")}`,
    `RSS feed: ${baseUrl}/feed.xml`,
    "",
  ]
}

export function buildLlmsTxt(baseUrl: string, posts: LlmsPost[], projects: LlmsProject[]): string {
  const lines = header(baseUrl)

  lines.push("## Services", "")
  lines.push(`- [Home and services](${baseUrl}/): fractional CTO services, FAQ and contact`, "")

  lines.push("## Articles", "")
  for (const post of posts) {
    const note = oneLine(post.seo_description || post.excerpt)
    lines.push(`- [${oneLine(post.title)}](${baseUrl}/posts/${post.slug})${note ? `: ${note}` : ""}`)
  }
  lines.push("")

  if (projects.length > 0) {
    lines.push("## Projects", "")
    for (const project of projects) {
      const note = oneLine(project.summary)
      lines.push(`- [${oneLine(project.name)}](${baseUrl}/projects/${project.slug})${note ? `: ${note}` : ""}`)
    }
    lines.push("")
  }

  lines.push("## Optional", "")
  lines.push(`- [Full text of all articles](${baseUrl}/llms-full.txt): every article as markdown in one file`)
  lines.push(`- [Sitemap](${baseUrl}/sitemap.xml)`)
  lines.push("")
  return lines.join("\n")
}

export function buildLlmsFullTxt(baseUrl: string, posts: LlmsPost[], projects: LlmsProject[]): string {
  const lines = header(baseUrl)

  lines.push("## FAQ", "")
  for (const faq of FAQ_PAIRS) lines.push(`### ${faq.question}`, "", faq.answer, "")

  if (projects.length > 0) {
    lines.push("## Projects", "")
    for (const project of projects) {
      lines.push(`- [${oneLine(project.name)}](${baseUrl}/projects/${project.slug}): ${oneLine(project.summary)}`)
    }
    lines.push("")
  }

  lines.push("## Articles", "")
  for (const post of posts) {
    lines.push(
      `### ${oneLine(post.title)}`,
      "",
      `URL: ${baseUrl}/posts/${post.slug}`,
      `Published: ${dateOnly(post.created_at)}`,
      "",
      post.content.trim(),
      "",
      "---",
      "",
    )
  }
  return lines.join("\n")
}

export function llmsResponse(body: string) {
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": LLMS_CACHE_CONTROL },
  })
}

export { getSiteUrl }
