import { beforeEach, describe, expect, it, vi } from "vitest"

const mcpHandler = vi.hoisted(() => vi.fn())

vi.mock("mcp-handler", () => ({ createMcpHandler: vi.fn(() => mcpHandler) }))
vi.mock("@/lib/mcp/tools", () => ({ registerTools: vi.fn() }))
vi.mock("@/lib/oauth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/oauth")>("@/lib/oauth")
  return { ...actual, requireMcpAccess: vi.fn() }
})

import { requireMcpAccess } from "@/lib/oauth"
import { DELETE, GET, POST } from "@/app/api/mcp/route"

const accessMock = vi.mocked(requireMcpAccess)
const rpc = () => new Request("http://x/api/mcp", { method: "POST", body: "{}" })

beforeEach(() => {
  accessMock.mockReset()
  mcpHandler.mockReset().mockResolvedValue(new Response("mcp-ok"))
})

describe("/api/mcp auth gate", () => {
  it.each([
    ["GET", GET],
    ["POST", POST],
    ["DELETE", DELETE],
  ])("returns 401 and never reaches the MCP handler for %s without a valid key", async (_name, method) => {
    accessMock.mockResolvedValue(null)
    const res = await method(rpc())
    expect(res.status).toBe(401)
    expect(res.headers.get("www-authenticate")).toBe(
      'Bearer resource_metadata="http://x/.well-known/oauth-protected-resource"',
    )
    expect(mcpHandler).not.toHaveBeenCalled()
  })

  it("delegates to the MCP handler when the key is valid", async () => {
    accessMock.mockResolvedValue({ kind: "api-key", user: { id: "blog-api", username: "blog-api" } })
    const res = await POST(rpc())
    expect(await res.text()).toBe("mcp-ok")
    expect(mcpHandler).toHaveBeenCalledTimes(1)
  })
})
