import Link from "next/link"
import { notFound } from "next/navigation"
import type { Metadata } from "next"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { getPublishedProjectBySlug, listProjects } from "@/lib/projects"
import { projectSummary } from "@/lib/project-summary"
import { getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"
import {
  buildBreadcrumbTrail,
  buildGraphJsonLd,
  buildProjectSchema,
  serializeJsonLd,
} from "@/lib/seo"

export const dynamic = "force-static"

type PageProps = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {

  const projects = await listProjects({ published: true })
  return projects.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const project = await getPublishedProjectBySlug(slug)
  if (!project) return { title: "Project not found", robots: { index: false } }

  const title = project.seo_title || project.name
  const description = projectSummary(project)
  const url = `/projects/${project.slug}`

  // Next.js replaces nested metadata objects, so repeat siteName/locale/card fields.
  return {
    title,
    description,
    keywords: project.seo_keywords || [],
    alternates: { canonical: url },
    openGraph: {
      images: [`/projects/${project.slug}/opengraph-image.png`],
      type: "website",
      url,
      siteName: SITE_NAME,
      locale: "en_US",
      title,
      description,
    },
    twitter: {
      images: [`/projects/${project.slug}/twitter-image.png`],
      card: "summary_large_image",
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
      title,
      description,
    },
  }
}

export default async function ProjectPage({ params }: PageProps) {
  const { slug } = await params
  const project = await getPublishedProjectBySlug(slug)
  if (!project) notFound()

  const baseUrl = getSiteUrl()
  const jsonLd = buildGraphJsonLd([
    buildProjectSchema(project, baseUrl),
    buildBreadcrumbTrail([
      { name: "Home", url: `${baseUrl}/` },
      { name: "Projects", url: `${baseUrl}/projects/` },
      { name: project.name, url: `${baseUrl}/projects/${project.slug}/` },
    ]),
  ])

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <main className="min-h-screen">
        <div className="max-w-3xl mx-auto px-6 md:px-10 pt-16 md:pt-24 pb-20">
          <Link
            href="/projects"
            className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
          >
            ← All projects
          </Link>

          <article className="mt-10 animate-fade-up">
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              Project
            </p>
            <h1 className="font-serif text-3xl md:text-4xl lg:text-[2.6rem] font-normal leading-[1.15] tracking-tight text-balance mb-4">
              {project.name}
            </h1>
            <p className="text-base leading-[1.7] text-muted-foreground mb-8">{project.tagline}</p>

            {project.image_url && (
              // Plain <img>: remote domain is not configured for next/image.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={project.image_url}
                alt={project.name}
                className="w-full border border-border mb-8"
              />
            )}

            <div className="flex flex-wrap items-center gap-3 mb-10">
              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block border border-foreground px-7 py-2.5 font-serif text-lg italic hover:bg-foreground hover:text-background transition-colors"
              >
                Visit project →
              </a>
              {project.repo_url && (
                <a
                  href={project.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block border border-border px-7 py-2.5 font-mono text-[10px] tracking-widest uppercase hover:border-foreground transition-colors"
                >
                  Source
                </a>
              )}
            </div>

            <div className="editorial-prose">
              <div
                className="prose prose-neutral dark:prose-invert max-w-none
                prose-headings:font-serif prose-headings:font-normal prose-headings:tracking-tight
                prose-h2:text-2xl prose-h3:text-xl prose-h4:text-lg
                prose-blockquote:border-l-gold prose-blockquote:font-serif prose-blockquote:not-italic
                prose-code:font-mono prose-code:text-[0.82em] prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-sm
                prose-pre:bg-muted prose-pre:border prose-pre:border-border prose-pre:rounded-none
                prose-hr:border-border prose-img:rounded-none"
              >
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    table: ({ node: _node, ...props }) => (
                      <div className="overflow-x-auto">
                        <table {...props} />
                      </div>
                    ),
                  }}
                >
                  {project.description}
                </ReactMarkdown>
              </div>
            </div>
          </article>
        </div>
      </main>
    </>
  )
}

export const dynamicParams = false
