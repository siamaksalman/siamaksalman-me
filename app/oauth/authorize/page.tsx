import { redirect } from "next/navigation"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getSession } from "@/lib/auth"
import { MAX_CONNECTION_NAME_LENGTH } from "@/lib/oauth-connections"
import { buildRedirect, hashAuthorizeRequest, signCsrf, toParamRecord, validateAuthorizeParams } from "@/lib/oauth"
import type { Metadata } from "next"

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

export const dynamic = "force-dynamic"

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <Card className="w-full max-w-md p-6 space-y-4">
        <h1 className="text-xl font-semibold">{title}</h1>
        {children}
      </Card>
    </div>
  )
}

export default async function AuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const raw = await searchParams
  const params = toParamRecord(Object.entries(raw))
  const validation = validateAuthorizeParams(params)

  if (!validation.ok) {
    if (validation.kind === "fatal") {
      return (
        <Message title="Authorization request invalid">
          <p className="text-sm text-muted-foreground">{validation.message}</p>
        </Message>
      )
    }
    redirect(
      buildRedirect(validation.redirectUri, {
        error: validation.error,
        error_description: validation.description,
        state: validation.state,
      }),
    )
  }

  const session = await getSession()
  if (!session) {
    const query = new URLSearchParams(Object.entries(params).filter((entry): entry is [string, string] => entry[1] !== undefined))
    redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${query}`)}`)
  }

  const { request } = validation
  const csrf = await signCsrf(session.username, hashAuthorizeRequest(request))
  const host = new URL(request.redirectUri).host

  return (
    <Message title="Authorize MCP access">
      <p className="text-sm text-muted-foreground">
        An application wants to publish and manage posts on this blog through MCP. After approval it will redirect to{" "}
        <strong className="text-foreground break-all">{host}</strong>. Only approve if you started this connection.
      </p>
      <form method="POST" action="/api/oauth/authorize" className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="connection-name">Connection name</Label>
          <Input
            id="connection-name"
            name="name"
            defaultValue={host}
            maxLength={MAX_CONNECTION_NAME_LENGTH}
            placeholder="e.g. Grok, pi"
          />
          <p className="text-xs text-muted-foreground">Shown in Admin → Settings → Connected apps, where you can revoke it.</p>
        </div>
        <input type="hidden" name="response_type" value="code" />
        <input type="hidden" name="client_id" value={request.clientId} />
        <input type="hidden" name="redirect_uri" value={request.redirectUri} />
        <input type="hidden" name="code_challenge" value={request.codeChallenge} />
        <input type="hidden" name="code_challenge_method" value="S256" />
        {request.state !== null && <input type="hidden" name="state" value={request.state} />}
        <input type="hidden" name="csrf" value={csrf} />
        <div className="flex gap-2">
          <Button type="submit" name="decision" value="approve">
            Approve
          </Button>
          <Button type="submit" name="decision" value="deny" variant="outline">
            Deny
          </Button>
        </div>
      </form>
    </Message>
  )
}
