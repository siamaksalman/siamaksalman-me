/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Prevent heavy native packages from being bundled server-side
  serverExternalPackages: ["sharp"],
  // Opt into the agent-driven security upgrade flow (nudge retries, advisory wiring).
  experimental: { agentUpgrade: "security" },
  // Satisfy Turbopack's requirement when a webpack config is also present
  turbopack: {},
  // Alias sharp to false on the client (webpack path only)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        "sharp": false,
      }
    }
    return config
  },
  async headers() {
    return [
      {
        // Consent page must never be framed (clickjacking the Approve button).
        source: "/oauth/authorize",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ]
  },
  async redirects() {
    // Redirect ?lang=<code> query params to locale paths
    const localeMap = {
      es: "es-ES",
      fr: "fr-FR",
      de: "de-DE",
      it: "it-IT",
      pt: "pt-BR",
      ar: "ar-SA",
      zh: "zh-CN",
      ja: "ja-JP",
      ko: "ko-KR",
    }
    return [
      // Portrait was renamed; keep the old URL working for search engines and social caches.
      { source: "/placeholder-user.jpg", destination: "/siamak-salman.jpg", permanent: true },
      ...Object.entries(localeMap).map(([code, locale]) => ({
        source: "/posts/:slug",
        has: [{ type: "query", key: "lang", value: code }],
        destination: `/${locale}/posts/:slug`,
        permanent: true,
      })),
    ]
  },
}

export default nextConfig
