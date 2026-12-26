import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"
import { SITE_TITLE } from "@/lib/site"

export const alt = SITE_TITLE
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderOgCard({
    eyebrow: "Fractional CTO · Writer",
    title: "Strategic technology leadership for growing businesses.",
    description: "Writing on technology, architecture, and building things that matter.",
  })
}

export const dynamic = "force-static"
