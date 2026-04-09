// Procedural SVG illustrations for posts — cycles through 5 designs by index

const ILLUSTRATIONS = [
  // 0 — Mountains
  <svg key="mountains" viewBox="0 0 200 110" fill="none" stroke="currentColor" aria-hidden>
    <polyline points="10,100 70,18 130,100" strokeWidth="1.2" />
    <polyline points="60,100 105,42 150,100" strokeWidth="1.2" opacity="0.4" />
    <line x1="0" y1="100" x2="200" y2="100" strokeWidth="0.8" opacity="0.25" />
    <circle cx="70" cy="18" r="3" fill="currentColor" opacity="0.3" />
  </svg>,

  // 1 — Concentric circles
  <svg key="circles" viewBox="0 0 200 110" fill="none" stroke="currentColor" aria-hidden>
    {[8, 20, 33, 47, 62].map((r, i) => (
      <circle key={r} cx="100" cy="55" r={r} strokeWidth="1" opacity={1 - i * 0.16} />
    ))}
    <circle cx="100" cy="55" r="3" fill="currentColor" opacity="0.5" />
  </svg>,

  // 2 — Dot grid
  <svg key="dots" viewBox="0 0 200 110" fill="currentColor" aria-hidden>
    {[0, 1, 2, 3, 4, 5, 6].flatMap((col) =>
      [0, 1, 2, 3].map((row) => (
        <circle
          key={`${col}-${row}`}
          cx={22 + col * 27}
          cy={18 + row * 25}
          r={2.5}
          opacity={(col + row) % 3 === 0 ? 0.75 : 0.15}
        />
      ))
    )}
  </svg>,

  // 3 — Wave lines
  <svg key="waves" viewBox="0 0 200 110" fill="none" stroke="currentColor" aria-hidden>
    {[0, 1, 2, 3].map((i) => (
      <path
        key={i}
        d={`M 0 ${30 + i * 18} Q 50 ${12 + i * 18} 100 ${30 + i * 18} Q 150 ${48 + i * 18} 200 ${30 + i * 18}`}
        strokeWidth="1.2"
        opacity={1 - i * 0.22}
      />
    ))}
  </svg>,

  // 4 — Diamond row
  <svg key="diamonds" viewBox="0 0 200 110" fill="none" stroke="currentColor" aria-hidden>
    {[0, 1, 2, 3, 4].map((i) => (
      <polygon
        key={i}
        points={`${28 + i * 38},55 ${46 + i * 38},30 ${64 + i * 38},55 ${46 + i * 38},80`}
        strokeWidth="1"
        opacity={1 - i * 0.18}
      />
    ))}
  </svg>,
]

export function PostIllustration({ index }: { index: number }) {
  return (
    <div className="h-24 w-full max-w-sm text-foreground/20 mb-4">
      {ILLUSTRATIONS[index % ILLUSTRATIONS.length]}
    </div>
  )
}
