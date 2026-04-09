/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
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
