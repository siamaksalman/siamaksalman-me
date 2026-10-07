import { createMcpHandler } from "mcp-handler"

import { unauthorized } from "@/lib/content-auth"
import { getOrigin, requireMcpAccess } from "@/lib/oauth"
import { registerTools } from "@/lib/mcp/tools"

export const maxDuration = 60

const mcpHandler = createMcpHandler(
  (server) => {
    registerTools(server)
  },
  { serverInfo: { name: "blog-admin", version: "1.0.0" } },
  { basePath: "/api", maxDuration: 60, disableSse: true },
)

// API keys or OAuth access tokens: no session cookie, 401 before any MCP processing.
async function handler(request: Request) {
  const access = await requireMcpAccess(request)
  if (!access) {
    const origin = getOrigin(request.headers, request.url)
    const response = unauthorized()
    response.headers.set("WWW-Authenticate", `Bearer resource_metadata="${origin}/.well-known/oauth-protected-resource"`)
    return response
  }

  return mcpHandler(request)
}

export { handler as GET, handler as POST, handler as DELETE }
