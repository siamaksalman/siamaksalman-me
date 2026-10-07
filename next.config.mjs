/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  // Prevent heavy native packages from being bundled server-side
  serverExternalPackages: ["onnxruntime-node", "sharp", "kokoro-js", "@huggingface/transformers"],
  // Satisfy Turbopack's requirement when a webpack config is also present
  turbopack: {},
  // Alias onnxruntime-node to false on the client (webpack path only)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve.alias = {
        ...config.resolve.alias,
        "onnxruntime-node": false,
        "sharp": false,
      }
    }
    return config
  },
  // Required headers for SharedArrayBuffer (ONNX multi-threading)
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
      {
        source: "/posts/:path*",
        headers: [
          { key: "Cross-Origin-Embedder-Policy", value: "require-corp" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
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
    return Object.entries(localeMap).map(([code, locale]) => ({
      source: "/posts/:slug",
      has: [{ type: "query", key: "lang", value: code }],
      destination: `/${locale}/posts/:slug`,
      permanent: true,
    }))
  },
}

export default nextConfig
