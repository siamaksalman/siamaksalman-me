import { beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("@/lib/content-auth", async () => {
  const { NextResponse } = await import("next/server")
  return {
    requireContentAccess: vi.fn(),
    unauthorized: () => NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
  }
})
vi.mock("@/lib/admin-lists", () => ({ listPostsPage: vi.fn(), listProjectsPage: vi.fn() }))
vi.mock("@/lib/projects", async () => {
  const actual = await vi.importActual<typeof import("@/lib/projects")>("@/lib/projects")
  return { ...actual, listProjects: vi.fn(), createProject: vi.fn() }
})
vi.mock("@/lib/posts", () => ({ insertPost: vi.fn() }))
vi.mock("@/lib/db", () => ({ sql: vi.fn() }))

import { requireContentAccess } from "@/lib/content-auth"
import { listPostsPage, listProjectsPage } from "@/lib/admin-lists"
import { listProjects } from "@/lib/projects"
import { sql } from "@/lib/db"
import { GET as GET_POSTS } from "@/app/api/posts/route"
import { GET as GET_PROJECTS } from "@/app/api/projects/route"

const accessMock = vi.mocked(requireContentAccess)
const postsPage = vi.mocked(listPostsPage)
const projectsPage = vi.mocked(listProjectsPage)
const listMock = vi.mocked(listProjects)
const sqlMock = vi.mocked(sql)
const req = (qs = "") => new Request(`http://x/api/x${qs}`)
const paged = { items: [], total: 0, page: 1, totalPages: 1 }

beforeEach(() => {
  accessMock.mockReset().mockResolvedValue({ kind: "session" } as never)
  for (const m of [postsPage, projectsPage, listMock, sqlMock]) m.mockReset()
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("GET /api/posts", () => {
  it("returns the legacy array when no list params are present", async () => {
    sqlMock.mockResolvedValue([{ id: "1", content: "full" }])
    const res = await GET_POSTS(req())
    expect(await res.json()).toEqual([{ id: "1", content: "full" }])
    expect(postsPage).not.toHaveBeenCalled()
  })

  it("returns the paginated shape when params are present", async () => {
    postsPage.mockResolvedValue(paged)
    const res = await GET_POSTS(req("?page=2&q=%20hi%20&status=draft"))
    expect(await res.json()).toEqual(paged)
    expect(postsPage).toHaveBeenCalledWith({ page: 2, q: "hi", status: "draft" })
    expect(sqlMock).not.toHaveBeenCalled()
  })

  it("treats empty page= and status=all as paged mode; empty status= is a 400", async () => {
    postsPage.mockResolvedValue(paged)
    await GET_POSTS(req("?page="))
    expect(postsPage).toHaveBeenLastCalledWith({ page: 1, q: "", status: "all" })
    await GET_POSTS(req("?status=all"))
    expect(postsPage).toHaveBeenLastCalledWith({ page: 1, q: "", status: "all" })
    expect((await GET_POSTS(req("?status="))).status).toBe(400)
  })

  it("400s on invalid status", async () => {
    expect((await GET_POSTS(req("?status=nope"))).status).toBe(400)
    expect(postsPage).not.toHaveBeenCalled()
  })

  it("401s without access, before touching data", async () => {
    accessMock.mockResolvedValue(null as never)
    expect((await GET_POSTS(req("?page=1"))).status).toBe(401)
    expect(postsPage).not.toHaveBeenCalled()
    expect(sqlMock).not.toHaveBeenCalled()
  })
})

describe("GET /api/projects", () => {
  it("returns the legacy array when no list params are present", async () => {
    listMock.mockResolvedValue([{ id: "1" }] as never)
    const res = await GET_PROJECTS(req())
    expect(await res.json()).toEqual([{ id: "1" }])
    expect(projectsPage).not.toHaveBeenCalled()
  })

  it("returns the paginated shape when params are present", async () => {
    projectsPage.mockResolvedValue(paged)
    const res = await GET_PROJECTS(req("?status=published"))
    expect(await res.json()).toEqual(paged)
    expect(projectsPage).toHaveBeenCalledWith({ page: 1, q: "", status: "published" })
    expect(listMock).not.toHaveBeenCalled()
  })

  it("400s on invalid status", async () => {
    expect((await GET_PROJECTS(req("?status=x"))).status).toBe(400)
  })

  it("401s without access", async () => {
    accessMock.mockResolvedValue(null as never)
    expect((await GET_PROJECTS(req("?q=a"))).status).toBe(401)
    expect(projectsPage).not.toHaveBeenCalled()
  })
})
