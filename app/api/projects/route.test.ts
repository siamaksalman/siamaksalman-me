import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/content-auth", async () => {
  const { NextResponse } = await import("next/server")
  return {
    requireContentAccess: vi.fn(),
    unauthorized: () => NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  }
})
vi.mock("@/lib/projects", async () => {
  const actual = await vi.importActual<typeof import("@/lib/projects")>("@/lib/projects")
  return {
    createProjectSchema: actual.createProjectSchema,
    updateProjectSchema: actual.updateProjectSchema,
    listProjects: vi.fn(),
    getProjectById: vi.fn(),
    createProject: vi.fn(),
    updateProject: vi.fn(),
    deleteProject: vi.fn(),
  }
})
vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { requireContentAccess } from "@/lib/content-auth"
import { createProject, deleteProject, getProjectById, listProjects, updateProject } from "@/lib/projects"
import { DELETE, GET as GET_ONE, PATCH } from "@/app/api/projects/[id]/route"
import { GET, POST } from "@/app/api/projects/route"

const accessMock = vi.mocked(requireContentAccess)
const listMock = vi.mocked(listProjects)
const getMock = vi.mocked(getProjectById)
const createMock = vi.mocked(createProject)
const updateMock = vi.mocked(updateProject)
const deleteMock = vi.mocked(deleteProject)

const UUID = "123e4567-e89b-12d3-a456-426614174000"
const req = (method: string, body?: unknown) =>
  new Request("http://x/api/projects", {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  })
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const valid = { name: "App", description: "d", url: "https://example.com" }

beforeEach(() => {
  accessMock.mockReset().mockResolvedValue({ kind: "session" } as never)
  for (const m of [listMock, getMock, createMock, updateMock, deleteMock]) m.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("auth", () => {
  it("returns 401 for every method without access and calls no data function", async () => {
    accessMock.mockResolvedValue(null as never)
    expect((await GET(req("GET"))).status).toBe(401)
    expect((await POST(req("POST", valid))).status).toBe(401)
    expect((await GET_ONE(req("GET"), ctx(UUID))).status).toBe(401)
    expect((await PATCH(req("PATCH", {}), ctx(UUID))).status).toBe(401)
    expect((await DELETE(req("DELETE"), ctx(UUID))).status).toBe(401)
    for (const m of [listMock, getMock, createMock, updateMock, deleteMock]) expect(m).not.toHaveBeenCalled()
  })
})

describe("POST", () => {
  it("rejects a javascript: url with 400", async () => {
    const res = await POST(req("POST", { ...valid, url: "javascript:alert(1)" }))
    expect(res.status).toBe(400)
    expect(createMock).not.toHaveBeenCalled()
  })
  it("rejects invalid JSON with 400", async () => {
    expect((await POST(req("POST", "{nope"))).status).toBe(400)
  })
  it("creates with 201", async () => {
    createMock.mockResolvedValue({ id: UUID } as never)
    const res = await POST(req("POST", valid))
    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ id: UUID })
  })
})

describe("GET", () => {
  it("lists all projects", async () => {
    listMock.mockResolvedValue([{ id: UUID } as never])
    const res = await GET(req("GET"))
    expect(res.status).toBe(200)
    expect(listMock).toHaveBeenCalledWith()
  })
})

describe("[id]", () => {
  it("returns 404 for a non-UUID id without calling the data layer", async () => {
    expect((await GET_ONE(req("GET"), ctx("abc"))).status).toBe(404)
    expect((await PATCH(req("PATCH", {}), ctx("abc"))).status).toBe(404)
    expect((await DELETE(req("DELETE"), ctx("abc"))).status).toBe(404)
    expect(getMock).not.toHaveBeenCalled()
    expect(updateMock).not.toHaveBeenCalled()
    expect(deleteMock).not.toHaveBeenCalled()
  })
  it("GET 404 for unknown id", async () => {
    getMock.mockResolvedValue(null)
    expect((await GET_ONE(req("GET"), ctx(UUID))).status).toBe(404)
  })
  it("PATCH passes exactly the parsed patch", async () => {
    updateMock.mockResolvedValue({ id: UUID } as never)
    const res = await PATCH(req("PATCH", { published: false }), ctx(UUID))
    expect(res.status).toBe(200)
    expect(updateMock).toHaveBeenCalledWith(UUID, { published: false })
  })
  it("PATCH 409 on slug_taken", async () => {
    updateMock.mockResolvedValue("slug_taken")
    const res = await PATCH(req("PATCH", { slug: "x" }), ctx(UUID))
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ error: "Slug already in use" })
  })
  it("PATCH 404 for missing project, 400 for bad body", async () => {
    updateMock.mockResolvedValue(null)
    expect((await PATCH(req("PATCH", { name: "x" }), ctx(UUID))).status).toBe(404)
    expect((await PATCH(req("PATCH", { url: "ftp://x" }), ctx(UUID))).status).toBe(400)
  })
  it("DELETE rejects API-key access with 403 (deletion is admin-panel only)", async () => {
    accessMock.mockResolvedValue({ kind: "api-key" } as never)
    expect((await DELETE(req("DELETE"), ctx(UUID))).status).toBe(403)
    expect(deleteMock).not.toHaveBeenCalled()
  })
  it("DELETE 404 for missing id, 200 when deleted", async () => {
    deleteMock.mockResolvedValue(false)
    expect((await DELETE(req("DELETE"), ctx(UUID))).status).toBe(404)
    deleteMock.mockResolvedValue(true)
    expect((await DELETE(req("DELETE"), ctx(UUID))).status).toBe(200)
  })
})
