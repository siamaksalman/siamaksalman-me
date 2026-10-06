import { NextResponse } from "next/server"

import { OAUTH_SCOPE, getOrigin } from "@/lib/oauth"

export function GET(request: Request) {
  const origin = getOrigin(request.headers, request.url)
  return NextResponse.json(
    {
      resource: `${origin}/api/mcp`,
      authorization_servers: [origin],
      scopes_supported: [OAUTH_SCOPE],
      bearer_methods_supported: ["header"],
    },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  )
}
