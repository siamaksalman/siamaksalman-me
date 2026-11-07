"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { CROW_ART, type CrowArt, type CrowName } from "@/components/crow-art"

export const MAARITEAL_URL = "https://maariteal.com"

/** Range (percent of the line's width) a crow's left edge can land in. */
const CROW_MIN_LEFT = 4
const CROW_MAX_LEFT = 86
/** Per-load wobble (± percent) around the visitor's own base position. */
const CROW_JITTER = 4
const SEED_KEY = "crow-seed"

/** A stable per-visitor seed, kept in localStorage; falls back to a fresh one if storage is blocked. */
function getVisitorSeed(): number {
  try {
    const stored = Number(localStorage.getItem(SEED_KEY))
    if (Number.isInteger(stored) && stored > 0) return stored
    const seed = 1 + Math.floor(Math.random() * 0x7fffffff)
    localStorage.setItem(SEED_KEY, String(seed))
    return seed
  } catch {
    return 1 + Math.floor(Math.random() * 0x7fffffff)
  }
}

/** Deterministic 0..1 value from the visitor seed and a crow's name (FNV-1a style mix). */
function seededUnit(seed: number, name: string): number {
  let h = 2166136261 ^ seed
  for (let i = 0; i < name.length; i++) {
    h = Math.imul(h ^ name.charCodeAt(i), 16777619)
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822507)
  h ^= h >>> 13
  return (h >>> 0) / 0x100000000
}

function crowLeft(crow: string): number {
  const base = CROW_MIN_LEFT + seededUnit(getVisitorSeed(), crow) * (CROW_MAX_LEFT - CROW_MIN_LEFT)
  const jitter = (Math.random() * 2 - 1) * CROW_JITTER
  return Math.min(CROW_MAX_LEFT, Math.max(CROW_MIN_LEFT, base + jitter))
}

function ArtSvg({
  art,
  className,
  ...aria
}: {
  art: CrowArt
  className?: string
} & ({ "aria-hidden": true } | { role: "img"; "aria-label": string })) {
  return (
    <svg
      viewBox={`0 0 ${art.width} ${art.height}`}
      fill="currentColor"
      className={cn("block w-auto", className)}
      {...aria}
    >
      <g transform={`translate(0,${art.height}) scale(0.1,-0.1)`}>
        {art.paths.map((d, i) => (
          <path key={i} d={d} />
        ))}
      </g>
    </svg>
  )
}

/**
 * A section divider with one of Maariteal's crows standing on it.
 * Renders the same 1px rule the page already uses; the crow's feet rest on the line
 * and it sits in the bottom padding of the section above, so it never covers text.
 */
export function CrowRule({
  crow,
  className,
  crowClassName,
  randomize = true,
}: {
  crow: CrowName
  /** Fallback horizontal position (used until mount, or when randomize is false), e.g. "right-[8%]". */
  className?: string
  /** Size of the crow, e.g. "h-12 md:h-16". */
  crowClassName?: string
  /** Place the crow by visitor (stable base spot + small per-load jitter). */
  randomize?: boolean
}) {
  // Computed on the client after mount, so server and client markup match (no hydration mismatch).
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    if (!randomize) return
    const id = requestAnimationFrame(() => setLeft(crowLeft(crow)))
    return () => cancelAnimationFrame(id)
  }, [randomize, crow])

  const placed = randomize && left !== null

  return (
    <div aria-hidden="true" className="relative border-t border-border">
      <div
        className={cn(
          "group absolute bottom-0 text-foreground",
          randomize && "transition-opacity duration-500",
          randomize && !placed && "opacity-0",
          !placed && className,
        )}
        style={placed ? { left: `${left}%` } : undefined}
      >
        <ArtSvg
          art={CROW_ART[crow]}
          aria-hidden
          className={cn(
            "origin-bottom transition-transform duration-300 ease-out",
            "motion-safe:group-hover:-translate-y-1.5 motion-safe:group-hover:-rotate-6",
            crowClassName ?? "h-12 md:h-16",
          )}
        />
      </div>
    </div>
  )
}

/** "the day i became a bird." in Maariteal's handwriting. */
export function CrowTitle({ className }: { className?: string }) {
  return (
    <ArtSvg
      art={CROW_ART.title}
      role="img"
      aria-label="the day i became a bird."
      className={cn("h-auto text-foreground", className ?? "w-64 md:w-80")}
    />
  )
}

/** Credit line for the drawings, linking to Maariteal's site. */
export function MaaritealCredit({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "font-mono text-[9px] tracking-widest uppercase text-muted-foreground",
        className,
      )}
    >
      Drawings by{" "}
      <a
        href={MAARITEAL_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-foreground underline underline-offset-2 hover:text-muted-foreground transition-colors"
      >
        Maariteal
      </a>
    </p>
  )
}
