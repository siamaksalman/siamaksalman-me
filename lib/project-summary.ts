import type { Project } from "@/lib/types"

// Pure (no DB import) so lib/seo.ts and tests can use it.
const SUMMARY_MAX = 160

function plainTextExcerpt(markdown: string, max = SUMMARY_MAX): string {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/~~~[\s\S]*?~~~/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, "")
    .replace(/(\*\*|__|\*|_|~~)/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
  if (text.length <= max) return text
  const cut = text.slice(0, max - 1)
  const lastSpace = cut.lastIndexOf(" ")
  const base = lastSpace > 0 ? cut.slice(0, lastSpace) : cut
  return base.replace(/[\s.,;:!?-]+$/, "") + "…"
}

/** seo_description, else tagline, else a plain-text excerpt of the Markdown description. */
export function projectSummary(
  project: Pick<Project, "seo_description" | "tagline" | "description">,
): string {
  return (
    project.seo_description?.trim() ||
    project.tagline?.trim() ||
    plainTextExcerpt(project.description ?? "")
  )
}
