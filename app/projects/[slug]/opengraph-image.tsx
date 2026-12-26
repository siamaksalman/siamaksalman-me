import { getPublishedProjectBySlug } from "@/lib/projects"
import { projectSummary } from "@/lib/project-summary"
import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"
import { SITE_TITLE } from "@/lib/site"

export const alt = SITE_TITLE
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const project = await getPublishedProjectBySlug(slug)

  if (!project) return renderOgCard({ title: SITE_TITLE })

  return renderOgCard({
    eyebrow: "Project",
    title: project.name,
    description: projectSummary(project) || undefined,
  })
}

export const dynamic = "force-static"

export const dynamicParams = false
export { generateStaticParams } from "./page"
