import Image from "next/image"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getPublishedPostsPage, parseListParams, type PostListItem } from "@/lib/post-search"
import { buildListHref } from "@/lib/list-url"
import { PostSearchForm } from "@/components/post-search-form"
import { PostPagination } from "@/components/post-pagination"
import type { Metadata } from "next"
import { Suspense } from "react"
import { TranslatedPostList } from "@/components/translated-post-list"
import { CrowRule, CrowTitle, MaaritealCredit } from "@/components/crows"
import { FEED_ALTERNATE_TYPES, getSiteUrl, SITE_NAME, TWITTER_HANDLE } from "@/lib/site"
import {
  serializeJsonLd,
  buildGraphJsonLd,
  buildWebSiteSchema,
  buildFaqSchema,
} from "@/lib/seo"

// ─── Metadata ───────────────────────────────────────────────────────────────

// Next.js replaces (not merges) nested metadata objects, so every openGraph/twitter
// field the layout set must be repeated here or it vanishes from the home page.
const HOME_TITLE = "Siamak Salman — Fractional CTO & Technical Leadership"
const HOME_DESCRIPTION =
  "Fractional CTO providing strategic technology leadership for growing businesses. Writing on technology, architecture, and building things that matter."

type HomeSearchParams = Promise<{ page?: string; q?: string; lang?: string }>

export async function generateMetadata({
  searchParams,
}: {
  searchParams: HomeSearchParams
}): Promise<Metadata> {
  const sp = await searchParams
  const { page: requestedPage, q } = parseListParams(sp)
  let canonical = "/"
  let title = HOME_TITLE
  let robots: Metadata["robots"] | undefined
  if (q) {
    robots = { index: false, follow: true }
  } else if (requestedPage > 1) {
    canonical = `/?page=${requestedPage}`
    title = `${HOME_TITLE} — Page ${requestedPage}`
  }
  return {
  title: { absolute: title },
  description: HOME_DESCRIPTION,
  keywords: [
    "Fractional CTO",
    "Technical Leadership",
    "Siamak Salman",
    "Technology Strategy",
    "Engineering Leadership",
    "Software Architecture",
    "Startup CTO",
    "Digital Transformation",
  ],
  openGraph: {
    type: "profile",
    url: canonical,
    siteName: SITE_NAME,
    locale: "en_US",
    title,
    description: HOME_DESCRIPTION,
    firstName: "Siamak",
    lastName: "Salman",
    username: TWITTER_HANDLE.slice(1),
  },
  twitter: {
    card: "summary_large_image",
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
    title,
    description: HOME_DESCRIPTION,
  },
  alternates: { canonical, types: FEED_ALTERNATE_TYPES },
  ...(robots ? { robots } : {}),
  }
}

export const revalidate = 0
export const dynamic = "force-dynamic"

// ─── Services ────────────────────────────────────────────────────────────────

const SERVICES = [
  {
    step: "01",
    title: "Strategic Planning & Vision",
    description:
      "Define your technology roadmap aligned with business goals. Create a clear technical vision that drives growth and innovation.",
  },
  {
    step: "02",
    title: "Technology Assessment",
    description:
      "Evaluate your current tech stack and identify opportunities for optimization. Get actionable insights to improve efficiency and reduce costs.",
  },
  {
    step: "03",
    title: "Team Leadership & Management",
    description:
      "Build and mentor high-performing engineering teams. Guidance on hiring, processes, and culture to maximize productivity.",
  },
  {
    step: "04",
    title: "Architecture & Analysis",
    description:
      "Design scalable systems and review technical decisions. Ensure your architecture supports current needs and future growth.",
  },
  {
    step: "05",
    title: "Growth & Scalability",
    description:
      "Implement strategies to scale your technology and team. Prepare your infrastructure for rapid growth and increased demand.",
  },
  {
    step: "06",
    title: "Innovation & Transformation",
    description:
      "Drive digital transformation and adopt emerging technologies. Stay competitive with modern tools and methodologies.",
  },
]

// ─── FAQ content (AEO: targets featured snippets & AI answers) ───────────────

const FAQ_PAIRS = [
  {
    question: "What is a Fractional CTO?",
    answer:
      "A Fractional CTO provides experienced technology leadership on a part-time or contract basis. They help growing businesses define their tech strategy, build engineering teams, and make critical architectural decisions — without the cost of a full-time executive.",
  },
  {
    question: "What services does Siamak Salman offer as a Fractional CTO?",
    answer:
      "Siamak Salman offers strategic technology planning and roadmapping, tech stack assessment and optimization, engineering team leadership and mentoring, system architecture design, scalability planning, and digital transformation guidance.",
  },
  {
    question: "Who is Siamak Salman?",
    answer:
      "Siamak Salman is a Fractional CTO and writer who provides strategic technology leadership for growing businesses. He writes about technology, software architecture, engineering leadership, and building things that matter.",
  },
  {
    question: "How can a Fractional CTO help a growing startup?",
    answer:
      "A Fractional CTO helps startups by defining a scalable technical roadmap, evaluating the current technology stack, hiring and mentoring engineers, designing resilient system architectures, and guiding the transition from early-stage to growth-stage engineering.",
  },
]

// ─── JSON-LD helper ──────────────────────────────────────────────────────────

function JsonLdScript({ data }: { data: object }) {
  // serializeJsonLd escapes <, >, & — safe against </script> injection
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function HomePage({ searchParams }: { searchParams: HomeSearchParams }) {
  const baseUrl = getSiteUrl()
  const sp = await searchParams
  const lang = typeof sp.lang === "string" && sp.lang ? sp.lang : "en"
  const { page: requestedPage, q } = parseListParams(sp)
  const { posts, total, page, totalPages } = await getPublishedPostsPage({ page: requestedPage, q })
  // An explicit out-of-range page redirects to the clamped page so the canonical is valid.
  if (page !== requestedPage && sp.page !== undefined) {
    redirect(buildListHref({ page, q, lang }))
  }

  const jsonLd = buildGraphJsonLd([
    buildWebSiteSchema(baseUrl),
    {
      "@type": "Person",
      "@id": `${baseUrl}/#person`,
      name: "Siamak Salman",
      jobTitle: "Fractional CTO",
      description:
        "Fractional CTO providing strategic technology leadership for growing businesses.",
      url: baseUrl,
      image: {
        "@type": "ImageObject",
        url: `${baseUrl}/placeholder-user.jpg`,
        width: 800,
        height: 800,
      },
      sameAs: [
        "https://siamaksalman.me",
        "https://x.com/batmak_diaries",
        "https://linkedin.com/in/siamaksalman",
        "https://cal.com/siamak-salman/15min",
      ],
      knowsAbout: [
        "Technology Strategy",
        "Software Architecture",
        "Engineering Leadership",
        "Digital Transformation",
        "Team Building",
        "Startup Scaling",
      ],
    },
    {
      "@type": "ProfessionalService",
      "@id": `${baseUrl}/#services`,
      name: "Siamak Salman — Fractional CTO Services",
      description:
        "Strategic technology leadership, architecture design, and engineering team management for growing businesses.",
      provider: { "@id": `${baseUrl}/#person` },
      hasOfferCatalog: {
        "@type": "OfferCatalog",
        name: "Fractional CTO Services",
        itemListElement: SERVICES.map((s, i) => ({
          "@type": "Offer",
          position: i + 1,
          name: s.title,
          description: s.description,
        })),
      },
    },
    {
      "@type": "Blog",
      "@id": `${baseUrl}/#blog`,
      name: "Siamak Salman — Writing",
      description:
        "Writing on technology, leadership, and building things that matter.",
      url: `${baseUrl}/#posts`,
      author: { "@id": `${baseUrl}/#person` },
      blogPost: posts.map((post: PostListItem) => ({
        "@type": "BlogPosting",
        headline: post.title,
        description: post.excerpt,
        url: `${baseUrl}/posts/${post.slug}`,
        datePublished: post.created_at,
        dateModified: post.updated_at || post.created_at,
        author: { "@id": `${baseUrl}/#person` },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": `${baseUrl}/posts/${post.slug}`,
        },
      })),
    },
    buildFaqSchema(FAQ_PAIRS),
  ])

  return (
    <>
      <JsonLdScript data={jsonLd} />

      <main className="min-h-screen">
        <div className="max-w-4xl mx-auto px-6 md:px-10">

          {/* ── Hero ─────────────────────────────────────────────────────── */}
          <header>
            <section
              aria-label="Introduction"
              className="pt-20 md:pt-28 pb-16 md:pb-20 grid md:grid-cols-[1fr_auto] gap-10 md:gap-16 items-start"
            >
              <div>
                <h1 className="font-serif text-[3.5rem] md:text-[5rem] lg:text-[6rem] leading-[0.92] tracking-tight mb-5">
                  Siamak<br />Salman
                </h1>

                <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-6">
                  Fractional CTO · Technical Leadership · Writer
                </p>

                <p className="text-sm leading-[1.85] text-muted-foreground max-w-sm mb-10">
                  Providing strategic technology leadership for growing businesses.
                  Transform your vision into reality with experienced technical guidance.
                  I also write about technology, teams, and the ideas behind building
                  things that matter.
                </p>

                <div className="flex flex-wrap gap-3">
                  <a
                    href="https://cal.com/siamak-salman/15min"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block border border-foreground px-7 py-2.5 font-serif text-lg italic hover:bg-foreground hover:text-background transition-colors"
                  >
                    Work with me.
                  </a>
                  <a
                    href="#posts"
                    className="inline-block border border-border px-7 py-2.5 font-mono text-[10px] tracking-widest uppercase hover:border-foreground transition-colors"
                  >
                    Read.
                  </a>
                  <Link
                    href="/projects"
                    className="inline-block border border-border px-7 py-2.5 font-mono text-[10px] tracking-widest uppercase hover:border-foreground transition-colors"
                  >
                    Projects.
                  </Link>
                </div>
              </div>

              {/* Portrait */}
              <div className="relative w-40 md:w-48 shrink-0 mt-2 self-start">
                <div className="border border-border overflow-hidden">
                  <Image
                    src="/placeholder-user.jpg"
                    alt="Siamak Salman — Fractional CTO and writer"
                    width={192}
                    height={240}
                    className="w-full object-cover grayscale"
                    priority
                  />
                </div>
                <div
                  aria-hidden="true"
                  className="absolute -bottom-2.5 -right-2.5 w-full h-full border border-border -z-10"
                />
              </div>
            </section>
          </header>

          <CrowRule crow="walk" className="right-[6%] md:right-[10%]" crowClassName="h-14 md:h-[4.5rem]" />

          {/* ── How I Help ───────────────────────────────────────────────── */}
          <section
            id="how-i-help"
            aria-labelledby="services-heading"
            className="py-16 md:py-20"
          >
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              Services
            </p>
            <h2
              id="services-heading"
              className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
            >
              How I Help Your Business
            </h2>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-px border border-border bg-border">
              {SERVICES.map((service) => (
                <article
                  key={service.step}
                  className="bg-background p-6 hover:bg-accent/60 transition-colors"
                >
                  <span className="font-mono text-[10px] tracking-widest text-muted-foreground/60">
                    {service.step}
                  </span>
                  <h3 className="font-serif text-[1.05rem] mt-2 mb-3 leading-snug">
                    {service.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {service.description}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <CrowRule crow="look" className="left-[4%] md:left-[8%]" crowClassName="h-12 md:h-16" />

          {/* ── Writing ──────────────────────────────────────────────────── */}
          <section
            id="posts"
            aria-labelledby="writing-heading"
            className="py-16 md:py-20"
          >
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              Writing
            </p>
            <h2
              id="writing-heading"
              className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
            >
              {q ? `Results for “${q}”` : "Latest Articles"}
            </h2>
            {q && (
              <p className="-mt-8 mb-8">
                <Link
                  href={buildListHref({ lang })}
                  className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors border-b border-muted-foreground/30 hover:border-foreground pb-px"
                >
                  Clear
                </Link>
              </p>
            )}

            <PostSearchForm q={q} lang={lang} />

            <Suspense
              fallback={
                <div className="border-t border-border">
                  {Array(3)
                    .fill(0)
                    .map((_, i) => (
                      <div key={i} className="border-b border-border py-8 space-y-3">
                        <div className="h-24 bg-muted animate-pulse" />
                        <div className="h-5 bg-muted animate-pulse w-3/4" />
                        <div className="h-3 bg-muted animate-pulse w-32" />
                        <div className="h-3 bg-muted animate-pulse w-full" />
                        <div className="h-3 bg-muted animate-pulse w-2/3" />
                      </div>
                    ))}
                </div>
              }
            >
              {q && total === 0 ? (
                <div className="border-t border-border py-16 text-center">
                  <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
                    No posts match “{q}”
                  </p>
                </div>
              ) : (
                <TranslatedPostList key={`${page}-${q}`} initialPosts={posts} />
              )}
            </Suspense>
            <PostPagination page={page} totalPages={totalPages} q={q} lang={lang} />
          </section>

          {/* ── FAQ ──────────────────────────────────────────────────────── */}
          <CrowRule crow="fly" className="right-[18%] md:right-[28%]" crowClassName="h-12 md:h-16" />
          <section
            aria-labelledby="faq-heading"
            className="py-16 md:py-20"
          >
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-3">
              FAQ
            </p>
            <h2
              id="faq-heading"
              className="font-serif text-3xl md:text-[2.75rem] tracking-tight leading-tight mb-12"
            >
              Common Questions
            </h2>

            <dl className="divide-y divide-border">
              {FAQ_PAIRS.map((faq) => (
                <div key={faq.question} className="py-6">
                  <dt className="font-serif text-base mb-2">{faq.question}</dt>
                  <dd className="text-sm leading-[1.85] text-muted-foreground max-w-2xl">
                    {faq.answer}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {/* ── Newsletter ───────────────────────────────────────────────── */}
          <CrowRule crow="sit" className="left-[30%] md:left-[44%]" crowClassName="h-12 md:h-16" />
          <section
            aria-label="Newsletter subscription"
            className="py-14"
          >
            <p className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground mb-2">
              Newsletter
            </p>
            <p className="text-xs text-muted-foreground mb-5">
              Get an email when there is a new article
            </p>
            <div className="flex items-end gap-4 max-w-sm">
              <input
                type="email"
                placeholder="your email"
                aria-label="Your email address"
                className="flex-1 border-b border-border bg-transparent text-sm py-2 outline-none placeholder:text-muted-foreground/40 focus:border-foreground transition-colors"
              />
              <button
                type="button"
                className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-5 py-2 hover:bg-foreground hover:text-background transition-colors shrink-0"
              >
                Subscribe
              </button>
            </div>
          </section>

          {/* ── Footer ───────────────────────────────────────────────────── */}
          <CrowRule crow="branch" className="right-[4%] md:right-[6%]" crowClassName="h-11 md:h-12" />
          <footer className="py-8">
            <div className="mb-6">
              <CrowTitle className="w-40 md:w-48 -ml-1 mb-2" />
              <MaaritealCredit />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <p className="font-mono text-[9px] tracking-widest uppercase text-muted-foreground">
                © {new Date().getFullYear()} Siamak Salman
              </p>
              <nav aria-label="Footer navigation">
                <ul className="flex gap-6 list-none p-0 m-0">
                  <li>
                    <Link
                      href="/projects"
                      className="font-mono text-[9px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
                    >
                      Projects
                    </Link>
                  </li>
                  {[
                    { href: "https://siamaksalman.me", label: "Website" },
                    { href: "https://x.com/batmak_diaries", label: "X" },
                    { href: "https://linkedin.com/in/siamaksalman", label: "LinkedIn" },
                  ].map((link) => (
                    <li key={link.href}>
                      <a
                        href={link.href}
                        rel="noopener noreferrer"
                        target="_blank"
                        className="font-mono text-[9px] tracking-widest uppercase text-muted-foreground hover:text-foreground transition-colors"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            </div>
          </footer>

        </div>
      </main>
    </>
  )
}
