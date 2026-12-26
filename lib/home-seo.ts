import type { PostListCard } from "@/components/translated-post-list"
import type { PostListItem } from "@/lib/post-search"
import { readTime } from "@/lib/read-time"

// Homepage SEO content. Kept out of app/page.tsx so it can be unit-tested
// (Next.js page files may not export arbitrary values).

export const HOME_DESCRIPTION =
  "Fractional CTO helping teams adopt AI-native engineering. Writing on AI coding agents, software factories, and technical leadership."

export const BLOG_DESCRIPTION = "Writing on AI coding agents, software factories, and engineering leadership."

export const BOOKING_URL = "https://cal.com/siamak-salman/15min"

/** Profiles that identify the same person elsewhere. Not booking links or this site. */
export const IDENTITY_PROFILES = [
  "https://x.com/batmak_diaries",
  "https://linkedin.com/in/siamaksalman",
  "https://github.com/siamaksalman",
]

export const PORTRAIT_PATH = "/siamak-salman.jpg"

// AEO: targets featured snippets & AI answers. Rendered visibly and as FAQPage schema.
export const FAQ_PAIRS = [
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
      "Siamak Salman is a Fractional CTO and writer who provides strategic technology leadership for growing businesses. He writes about AI coding agents, software factories, verification loops, and engineering leadership in the age of AI.",
  },
  {
    question: "How do you move an engineering team to AI-native workflows?",
    answer:
      "Start where the bottleneck actually moves: verification, not code generation. Give coding agents written rules and deterministic harnesses (tests, type checks, review gates) so their output is checked automatically, keep humans on specification and review, and decide per codebase whether code is disposable or durable before deciding how much quality to enforce.",
  },
  {
    question: "How can a Fractional CTO help a growing startup?",
    answer:
      "A Fractional CTO helps startups by defining a scalable technical roadmap, evaluating the current technology stack, hiring and mentoring engineers, designing resilient system architectures, and guiding the transition from early-stage to growth-stage engineering.",
  },
]

export function buildPersonSchema(baseUrl: string) {
  return {
    "@type": "Person",
    "@id": `${baseUrl}/#person`,
    name: "Siamak Salman",
    jobTitle: "Fractional CTO",
    description: "Fractional CTO providing strategic technology leadership for growing businesses.",
    url: baseUrl,
    image: {
      "@type": "ImageObject",
      url: `${baseUrl}${PORTRAIT_PATH}`,
      width: 800,
      height: 800,
    },
    sameAs: IDENTITY_PROFILES,
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "Consultation booking",
      url: BOOKING_URL,
    },
    knowsAbout: [
      "AI-Native Engineering",
      "AI Coding Agents",
      "Agentic Software Development",
      "Technology Strategy",
      "Software Architecture",
      "Engineering Leadership",
      "Digital Transformation",
      "Team Building",
      "Startup Scaling",
    ],
  }
}

/** Only what the post card shows: full post bodies must not be serialized to the client. */
export function toPostListCard(post: PostListItem): PostListCard {
  return {
    id: post.id,
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt,
    created_at: post.created_at,
    readMinutes: readTime(post.content),
  }
}
