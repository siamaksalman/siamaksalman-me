import { NextResponse } from "next/server"

import { exchangeToken, getOrigin, toParamRecord } from "@/lib/oauth"

const NO_STORE = { "Cache-Control": "no-store", Pragma: "no-cache" }

export async function POST(request: Request) {
  try {
    const form = toParamRecord(await request.formData().then((data) => [...data.entries()]))
    const { status, body } = await exchangeToken(form, getOrigin(request.headers, request.url))
    return NextResponse.json(body, { status, headers: NO_STORE })
  } catch (error) {
    console.error("[v0] OAuth token error:", error)
    return NextResponse.json({ error: "server_error" }, { status: 500, headers: NO_STORE })
  }
}
