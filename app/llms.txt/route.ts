import { buildLlmsTxt, getSiteUrl, llmsResponse, loadLlmsPosts, loadLlmsProjects } from "@/lib/llms"

export const dynamic = "force-dynamic"

export async function GET() {
  const [posts, projects] = await Promise.all([loadLlmsPosts(), loadLlmsProjects()])
  return llmsResponse(buildLlmsTxt(getSiteUrl(), posts, projects))
}
