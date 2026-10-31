import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site"

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = "image/png"

const INK = "#1a1a1a"
const PAPER = "#f6f3ee"
const MUTED = "#6b6560"

let portraitDataUri: Promise<string> | null = null

function getPortrait() {
  portraitDataUri ??= readFile(join(process.cwd(), "public", "placeholder-user.jpg")).then(
    (buf) => `data:image/jpeg;base64,${buf.toString("base64")}`,
  )
  return portraitDataUri
}

// The bundled OG font only covers Latin; scripts outside it render as empty boxes.
export function hasOnlyLatinGlyphs(text: string) {
  return /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}\s]*$/u.test(text)
}

interface OgCardOptions {
  /** Large headline. */
  title: string
  /** Small uppercase line above the headline. */
  eyebrow?: string
  /** Supporting sentence under the headline. */
  description?: string
}

export async function renderOgCard({ title, eyebrow = SITE_TAGLINE, description }: OgCardOptions) {
  const portrait = await getPortrait()
  const titleSize = title.length > 70 ? 52 : title.length > 40 ? 62 : 76

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: PAPER,
          color: INK,
          padding: "64px 72px",
          gap: 56,
          alignItems: "center",
        }}
      >
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%" }}>
          <div style={{ display: "flex", fontSize: 19, letterSpacing: 3, textTransform: "uppercase", color: MUTED }}>
            {eyebrow}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
            <div style={{ display: "flex", fontSize: titleSize, lineHeight: 1.05, letterSpacing: -1.5, fontWeight: 700 }}>
              {title}
            </div>
            {description ? (
              <div style={{ display: "flex", fontSize: 28, lineHeight: 1.4, color: MUTED }}>
                {description.length > 140 ? `${description.slice(0, 137)}…` : description}
              </div>
            ) : null}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 26 }}>
            <div style={{ width: 40, height: 2, background: INK }} />
            {SITE_NAME}
          </div>
        </div>
        <div style={{ display: "flex", border: `2px solid ${INK}`, width: 380, height: 380, flexShrink: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={portrait} width={376} height={376} alt="" style={{ objectFit: "cover" }} />
        </div>
      </div>
    ),
    OG_SIZE,
  )
}
