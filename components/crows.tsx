import { cn } from "@/lib/utils"
import { CROW_ART, type CrowArt, type CrowName } from "@/components/crow-art"

export const MAARITEAL_URL = "https://maariteal.com"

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
}: {
  crow: CrowName
  /** Horizontal position of the crow, e.g. "right-[8%]". */
  className?: string
  /** Size of the crow, e.g. "h-12 md:h-16". */
  crowClassName?: string
}) {
  return (
    <div aria-hidden="true" className="relative border-t border-border">
      <div
        className={cn(
          "group absolute bottom-0 text-foreground",
          className,
        )}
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
