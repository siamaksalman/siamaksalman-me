import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from "@/lib/og"

export const alt = "All Articles — Siamak Salman"
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderOgCard({
    eyebrow: "Writing",
    title: "All Articles",
    description: "AI coding agents, software factories, verification loops and engineering leadership.",
  })
}

export const dynamic = "force-static"
