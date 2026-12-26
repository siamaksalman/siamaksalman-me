import { existsSync } from "node:fs"
import { join } from "node:path"

import { describe, expect, it } from "vitest"

import nextConfig from "./next.config.mjs"

describe("next.config redirects", () => {
  it("permanently redirects the old portrait URL to the renamed file", async () => {
    const redirects = await nextConfig.redirects!()
    expect(redirects).toContainEqual({
      source: "/placeholder-user.jpg",
      destination: "/siamak-salman.jpg",
      permanent: true,
    })
  })

  it("the redirect target exists and the old file is gone (else the redirect would be shadowed)", () => {
    expect(existsSync(join(process.cwd(), "public", "siamak-salman.jpg"))).toBe(true)
    expect(existsSync(join(process.cwd(), "public", "placeholder-user.jpg"))).toBe(false)
  })

  it("keeps the ?lang= post redirects", async () => {
    const redirects = await nextConfig.redirects!()
    expect(redirects).toContainEqual(
      expect.objectContaining({ source: "/posts/:slug", destination: "/de-DE/posts/:slug", permanent: true }),
    )
  })
})
