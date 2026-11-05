"use client"

import { useCallback, useState } from "react"
import type { Post, Project } from "@/lib/types"
import type { AdminPostItem, AdminStatus } from "@/lib/admin-list-utils"
import type { CreateProjectInput } from "@/lib/projects"
import { ProjectEditor } from "@/components/project-editor"
import { ProjectList } from "@/components/project-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PostEditor, type PostEditorData } from "@/components/post-editor"
import { PostList } from "@/components/post-list"
import { RedirectsManager } from "@/components/admin/redirects-manager"
import { Button } from "@/components/ui/button"
import { ListToolbar } from "@/components/admin/list-toolbar"
import { ListPagination } from "@/components/admin/list-pagination"
import { useAdminList } from "@/components/admin/use-admin-list"
import { Plus, LogOut, Settings } from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"

interface ListBodyProps<T> {
  noun: string
  list: ReturnType<typeof useAdminList<T>>
  filtered: boolean
  render: (items: T[]) => React.ReactNode
}

function ListBody<T>({ noun, list, filtered, render }: ListBodyProps<T>) {
  const { data, loading, error } = list
  if (error) {
    return (
      <div role="alert" className="space-y-2 text-sm">
        <p className="text-destructive">Failed to load {noun}: {error}</p>
        <Button variant="outline" size="sm" onClick={list.reload}>
          Retry
        </Button>
      </div>
    )
  }
  if (!data) return <p role="status" className="text-muted-foreground">Loading...</p>
  return (
    <div className="space-y-4" aria-busy={loading}>
      {data.items.length === 0 ? (
        <p className="text-sm text-muted-foreground">{filtered ? `No ${noun} match your search or filter.` : `No ${noun} yet.`}</p>
      ) : (
        <div className={loading ? "opacity-60 transition-opacity" : "transition-opacity"}>{render(data.items)}</div>
      )}
      {data.total > 0 && (
        <ListPagination noun={noun} page={data.page} totalPages={data.totalPages} total={data.total} onPageChange={list.setPage} />
      )}
    </div>
  )
}

export default function AdminPage() {
  const router = useRouter()

  const postList = useAdminList<AdminPostItem>("/api/posts")
  const [editing, setEditing] = useState<Post | null>(null)
  const [creating, setCreating] = useState(false)
  const [loadingEditId, setLoadingEditId] = useState<string | null>(null)
  const [editError, setEditError] = useState<string | null>(null)
  const fetchPosts = postList.reload
  const { setQ: setPostQ, setStatus: setPostStatus, setPage: setPostPage } = postList
  const onPostQ = useCallback((q: string) => { setEditError(null); setPostQ(q) }, [setPostQ])
  const onPostStatus = useCallback((s: AdminStatus) => { setEditError(null); setPostStatus(s) }, [setPostStatus])
  const onPostPage = useCallback((p: number) => { setEditError(null); setPostPage(p) }, [setPostPage])

  const [tab, setTab] = useState("posts")
  const projectList = useAdminList<Project>("/api/projects")
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [creatingProject, setCreatingProject] = useState(false)
  const fetchProjects = projectList.reload

  const handleEditPost = async (item: AdminPostItem) => {
    setEditError(null)
    setLoadingEditId(item.id)
    try {
      const res = await fetch(`/api/posts/${item.id}`)
      if (!res.ok) throw new Error(`Request failed (${res.status})`)
      setEditing((await res.json()) as Post)
    } catch (error) {
      console.error("[v0] Failed to load post for editing:", error)
      setEditError("Could not load the post for editing. Please try again.")
    } finally {
      setLoadingEditId(null)
    }
  }

  const saveProject = async (url: string, method: "POST" | "PATCH", data: Partial<CreateProjectInput>) => {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      setCreatingProject(false)
      setEditingProject(null)
      fetchProjects()
      return null
    }
    const body = await res.json().catch(() => null)
    let message: string = body?.error || "Failed to save project"
    const issue = Array.isArray(body?.issues) ? body.issues[0] : null
    if (issue) {
      const path = Array.isArray(issue.path) ? issue.path.join(".") : ""
      message += `: ${path ? `${path} - ` : ""}${issue.message}`
    }
    return message
  }

  const handleCreateProject = (data: CreateProjectInput) => saveProject("/api/projects", "POST", data)

  const handleUpdateProject = (data: CreateProjectInput) => {
    if (!editingProject) return Promise.resolve(null)
    return saveProject(`/api/projects/${editingProject.id}`, "PATCH", data)
  }

  const handleDeleteProject = async (id: string) => {
    if (!confirm("Are you sure you want to delete this project?")) return
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" })
    if (res.ok) fetchProjects()
  }

  const handleTogglePublished = async (project: Project) => {
    const res = await fetch(`/api/projects/${project.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ published: !project.published }),
    })
    if (res.ok) fetchProjects()
  }

  const handleCreate = async (data: PostEditorData) => {
    const res = await fetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      setCreating(false)
      fetchPosts()
    }
  }

  const handleUpdate = async (data: PostEditorData) => {
    if (!editing) return
    const res = await fetch(`/api/posts/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    })
    if (res.ok) {
      setEditing(null)
      fetchPosts()
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this post?")) return
    const res = await fetch(`/api/posts/${id}`, { method: "DELETE" })
    if (res.ok) {
      fetchPosts()
    }
  }

  const handleSignOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  if (creating || editing) {
    return (
      <div className="min-h-screen p-8">
        <div className="max-w-4xl mx-auto">
          <PostEditor
            initialData={editing || undefined}
            onSave={editing ? handleUpdate : handleCreate}
            onCancel={() => {
              setCreating(false)
              setEditing(null)
            }}
          />
        </div>
      </div>
    )
  }

  if (creatingProject || editingProject) {
    return (
      <div className="min-h-screen p-8">
        <div className="max-w-4xl mx-auto">
          <ProjectEditor
            initialData={editingProject || undefined}
            onSave={editingProject ? handleUpdateProject : handleCreateProject}
            onCancel={() => {
              setCreatingProject(false)
              setEditingProject(null)
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">{tab === "projects" ? "Manage your projects" : "Manage your blog posts"}</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => (tab === "projects" ? setCreatingProject(true) : setCreating(true))}>
              <Plus className="h-4 w-4 mr-2" />
              {tab === "projects" ? "New Project" : "New Post"}
            </Button>
            <Button variant="outline" asChild>
              <Link href="/admin/settings">
                <Settings className="h-4 w-4 mr-2" />
                Settings
              </Link>
            </Button>
            <Button variant="outline" onClick={handleSignOut}>
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="posts">Posts</TabsTrigger>
            <TabsTrigger value="projects">Projects</TabsTrigger>
            <TabsTrigger value="redirects">Redirects</TabsTrigger>
          </TabsList>
          <TabsContent value="posts" className="mt-6 space-y-4">
            <ListToolbar
              noun="posts"
              q={postList.q}
              onQChange={onPostQ}
              status={postList.status}
              onStatusChange={onPostStatus}
            />
            {editError && (
              <p role="alert" className="text-sm text-destructive">
                {editError}
              </p>
            )}
            <ListBody
              noun="posts"
              list={{ ...postList, setPage: onPostPage }}
              filtered={postList.q !== "" || postList.status !== "all"}
              render={(items) => (
                <PostList posts={items} onEdit={handleEditPost} onDelete={handleDelete} loadingEditId={loadingEditId} />
              )}
            />
          </TabsContent>
          <TabsContent value="projects" className="mt-6 space-y-4">
            <ListToolbar
              noun="projects"
              q={projectList.q}
              onQChange={projectList.setQ}
              status={projectList.status}
              onStatusChange={projectList.setStatus}
            />
            <ListBody
              noun="projects"
              list={projectList}
              filtered={projectList.q !== "" || projectList.status !== "all"}
              render={(items) => (
                <ProjectList
                  projects={items}
                  onEdit={setEditingProject}
                  onDelete={handleDeleteProject}
                  onTogglePublished={handleTogglePublished}
                />
              )}
            />
          </TabsContent>
          <TabsContent value="redirects" className="mt-6">
            <RedirectsManager />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
