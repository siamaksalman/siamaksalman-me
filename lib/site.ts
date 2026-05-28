export function getSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_BASE_URL?.trim()
  if (explicit) {
    return explicit.replace(/\/$/, "")
  }

  if (process.env.VERCEL_ENV === "production") {
    const productionUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
    if (productionUrl) {
      return `https://${productionUrl.replace(/\/$/, "")}`
    }

    throw new Error("NEXT_PUBLIC_BASE_URL or VERCEL_PROJECT_PRODUCTION_URL must be set in production")
  }

  const vercelUrl = process.env.VERCEL_URL?.trim()
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/\/$/, "")}`
  }

  return "http://localhost:3000"
}
