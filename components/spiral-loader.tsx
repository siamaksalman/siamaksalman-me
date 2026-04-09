"use client"

import { useEffect, useRef } from "react"

const CONFIG = {
  particleCount: 86,
  trailSpan: 0.28,
  durationMs: 7800,
  pulseDurationMs: 6800,
  strokeWidth: 4.3,
  searchTurns: 4,
  searchBaseRadius: 8,
  searchRadiusAmp: 8.5,
  searchPulse: 2.4,
} as const

function spiralPoint(progress: number, detailScale: number) {
  const t = progress * Math.PI * 2
  const angle = t * CONFIG.searchTurns
  const radius =
    CONFIG.searchBaseRadius +
    (1 - Math.cos(t)) * (CONFIG.searchRadiusAmp + detailScale * CONFIG.searchPulse)
  return {
    x: 50 + Math.cos(angle) * radius,
    y: 50 + Math.sin(angle) * radius,
  }
}

function normalize(p: number) {
  return ((p % 1) + 1) % 1
}

function getDetailScale(time: number) {
  const angle = ((time % CONFIG.pulseDurationMs) / CONFIG.pulseDurationMs) * Math.PI * 2
  return 0.52 + ((Math.sin(angle + 0.55) + 1) / 2) * 0.48
}

function buildPath(detailScale: number, steps = 480) {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const { x, y } = spiralPoint(i / steps, detailScale)
    return `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`
  }).join(" ")
}

export function SpiralLoader({ size = 80 }: { size?: number }) {
  const pathRef = useRef<SVGPathElement>(null)
  const particleRefs = useRef<(SVGCircleElement | null)[]>([])

  useEffect(() => {
    const path = pathRef.current
    if (!path) return

    const startedAt = performance.now()
    let raf: number

    const render = (now: number) => {
      const time = now - startedAt
      const progress = (time % CONFIG.durationMs) / CONFIG.durationMs
      const detailScale = getDetailScale(time)

      path.setAttribute("d", buildPath(detailScale))

      particleRefs.current.forEach((node, i) => {
        if (!node) return
        const tailOffset = i / (CONFIG.particleCount - 1)
        const { x, y } = spiralPoint(normalize(progress - tailOffset * CONFIG.trailSpan), detailScale)
        const fade = Math.pow(1 - tailOffset, 0.56)
        node.setAttribute("cx", x.toFixed(2))
        node.setAttribute("cy", y.toFixed(2))
        node.setAttribute("r", (0.9 + fade * 2.7).toFixed(2))
        node.setAttribute("opacity", (0.04 + fade * 0.96).toFixed(3))
      })

      raf = requestAnimationFrame(render)
    }

    raf = requestAnimationFrame(render)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <svg
      viewBox="18 18 64 64"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
    >
      <path
        ref={pathRef}
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={CONFIG.strokeWidth}
        opacity={0.12}
      />
      {Array.from({ length: CONFIG.particleCount }, (_, i) => (
        <circle
          key={i}
          ref={(el) => { particleRefs.current[i] = el }}
          fill="currentColor"
        />
      ))}
    </svg>
  )
}
