import type { CrowName } from "@/components/crow-art"

/**
 * Independently moving body parts, in viewBox units (y down).
 * `cut` is removed from the static body; `clip` is the same region reaching a little
 * into the body so the moving copy overlaps it and never opens a seam at the joint.
 * `origin` is the joint the part rotates around.
 */
export type CrowPart = {
  name: string
  cut: string
  clip: string
  origin: readonly [number, number]
}

export const CROW_RIG: Partial<Record<CrowName, readonly CrowPart[]>> = {
  walk: [
    {
      name: "leg-back",
      cut: "606,590 702,590 702,846 606,846",
      clip: "604,520 704,520 704,846 604,846",
      origin: [658, 590],
    },
    {
      name: "leg-front",
      cut: "100,560 350,560 350,846 100,846",
      clip: "100,500 350,500 350,846 100,846",
      origin: [300, 560],
    },
  ],
}
