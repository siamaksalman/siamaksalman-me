export function buildListHref(params: { page?: number; q?: string; lang?: string }): string {
  const sp = new URLSearchParams()
  if (params.page && params.page > 1) sp.set("page", String(params.page))
  if (params.q) sp.set("q", params.q)
  if (params.lang && params.lang !== "en") sp.set("lang", params.lang)
  const qs = sp.toString()
  return `/${qs ? `?${qs}` : ""}#posts`
}
