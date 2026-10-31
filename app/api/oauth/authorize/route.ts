import { NextResponse } from "next/server"

import { getSession } from "@/lib/auth"
import {
  buildRedirect,
  hashAuthorizeRequest,
  signCode,
  toParamRecord,
  validateAuthorizeParams,
  verifyCsrf,
} from "@/lib/oauth"

// Consent form target. Re-validates everything: the form fields are untrusted input.
export async function POST(request: Request) {
  const session = await getSession()
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const form = toParamRecord(await request.formData().then((data) => [...data.entries()]))
  const validation = validateAuthorizeParams(form)
  if (!validation.ok) {
    if (validation.kind === "fatal") {
      return NextResponse.json({ error: validation.message }, { status: 400 })
    }
    return redirectTo(
      buildRedirect(validation.redirectUri, { error: validation.error, error_description: validation.description, state: validation.state }),
    )
  }

  const { request: authRequest } = validation
  if (!form.csrf || !(await verifyCsrf(form.csrf, session.username, hashAuthorizeRequest(authRequest)))) {
    return NextResponse.json({ error: "Invalid or expired consent form" }, { status: 403 })
  }

  if (form.decision !== "approve") {
    return redirectTo(buildRedirect(authRequest.redirectUri, { error: "access_denied", state: authRequest.state }))
  }

  const code = await signCode({
    redirectUri: authRequest.redirectUri,
    codeChallenge: authRequest.codeChallenge,
    name: form.name,
  })
  return redirectTo(buildRedirect(authRequest.redirectUri, { code, state: authRequest.state }))
}

function redirectTo(url: string) {
  return NextResponse.redirect(url, 303)
}
