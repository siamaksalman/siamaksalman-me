import { buildLlmsFullTxt, getSiteUrl, llmsResponse, loadLlmsPosts, loadLlmsProjects } from "@/lib/llms"

export const dynamic = "force-static"

export async function GET() {
  const [posts, projects] = await Promise.all([loadLlmsPosts(), loadLlmsProjects()])
  return llmsResponse(buildLlmsFullTxt(getSiteUrl(), posts, projects))
}
