import Link from "next/link";
import type { Metadata } from "next";
import { listProjects } from "@/lib/projects";
import { projectSummary } from "@/lib/project-summary";
import { getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site";
import {
  buildBreadcrumbTrail,
  buildGraphJsonLd,
  buildProjectListSchema,
  serializeJsonLd,
} from "@/lib/seo";

export const dynamic = "force-static";

const TITLE = "Projects";
const DESCRIPTION = "Products and open-source projects built by Siamak Salman.";

// Next.js replaces (not merges) nested metadata objects, so repeat siteName/locale/card.
export async function generateMetadata(): Promise<Metadata> {
  const projects = await listProjects({ published: true });
  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical: "/projects" },
    openGraph: {
      images: [`/opengraph-image.png`],
      type: "website",
      url: "/projects",
      siteName: SITE_NAME,
      locale: "en_US",
      title: TITLE,
      description: DESCRIPTION,
    },
    twitter: {
      images: [`/twitter-image.png`],
      card: "summary_large_image",
      site: TWITTER_HANDLE,
      creator: TWITTER_HANDLE,
      title: TITLE,
      description: DESCRIPTION,
    },
    ...(projects.length === 0
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export default async function ProjectsPage() {
  const baseUrl = getSiteUrl();
  const projects = await listProjects({ published: true });

  const jsonLd = buildGraphJsonLd([
    buildProjectListSchema(projects, baseUrl),
    buildBreadcrumbTrail([
      { name: "Home", url: `${baseUrl}/` },
      { name: "Projects", url: `${baseUrl}/projects/` },
    ]),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <main className="min-h-screen">
        <div className="max-w-4xl mx-auto px-6 md:px-10">
          <header className="pt-16 md:pt-24 pb-12">
            <Link
              href="/"
              className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Home
            </Link>
          </header>

          <section aria-labelledby="projects-heading" className="pb-20">
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              Projects
            </p>
            <h1
              id="projects-heading"
              className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
            >
              Things I&apos;ve built
            </h1>

            {projects.length === 0 ? (
              <div className="border-t border-border py-16 text-center">
                <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
                  No projects yet
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-px border border-border bg-border">
                {projects.map((project, i) => (
                  <article
                    key={project.id}
                    className="bg-background p-6 hover:bg-accent/60 transition-colors flex flex-col"
                  >
                    <span className="font-mono text-[10px] tracking-widest text-muted-foreground/60">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h2 className="font-serif text-[1.25rem] mt-2 mb-3 leading-snug">
                      <Link
                        href={`/projects/${project.slug}`}
                        className="hover:underline underline-offset-4"
                      >
                        {project.name}
                      </Link>
                    </h2>
                    <p className="text-xs leading-relaxed text-muted-foreground mb-5">
                      {project.tagline.trim()
                        ? project.tagline
                        : projectSummary(project)}
                    </p>
                    <a
                      href={project.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-auto self-start font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"
                    >
                      Visit →
                    </a>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </>
  );
}
