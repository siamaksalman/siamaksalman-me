import type { MetadataRoute } from "next"

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/", "/handler/"],
      },
      // AI crawlers are intentionally ALLOWED — this enables citation in AI-generated answers.
      // Uncomment below to block AI training use while allowing search indexing:
      // { userAgent: "GPTBot", disallow: "/" },
      // { userAgent: "ClaudeBot", disallow: "/" },
      // { userAgent: "PerplexityBot", disallow: "/" },
      // { userAgent: "Google-Extended", disallow: "/" },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
