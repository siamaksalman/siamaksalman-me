import { NextResponse } from "next/server"

import { OAUTH_SCOPE, getOrigin } from "@/lib/oauth"

export function GET(request: Request) {
  const origin = getOrigin(request.headers, request.url)
  return NextResponse.json(
    {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/api/oauth/token`,
      response_types_supported: ["code"],
      grant_types_supported: ["authorization_code", "refresh_token"],
      code_challenge_methods_supported: ["S256"],
      token_endpoint_auth_methods_supported: ["none"],
      scopes_supported: [OAUTH_SCOPE],
    },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  )
}
