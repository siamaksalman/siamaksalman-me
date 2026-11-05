"use client"

import { useEffect, useState } from "react"
import type { Post, Project } from "@/lib/types"
import type { CreateProjectInput } from "@/lib/projects"
import { ProjectEditor } from "@/components/project-editor"
import { ProjectList } from "@/components/project-list"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { PostEditor, type PostEditorData } from "@/components/post-editor"
import { PostList } from "@/components/post-list"
import { RedirectsManager } from "@/components/admin/redirects-manager"
import { Button } from "@/components/ui/button"
import { Plus, LogOut, Settings } from "lucide-react"
import { useRouter } from "next/navigation"
import Link from "next/link"

export default function AdminPage() {
  const router = useRouter()

  const [posts, setPosts] = useState<Post[]>([])
  const [editing, setEditing] = useState<Post | null>(null)
  const [creating, setCreating] = useState(false)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const fetchPosts = () => setReloadKey((key) => key + 1)

  const [tab, setTab] = useState("posts")
  const [projects, setProjects] = useState<Project[]>([])
  const [editingProject, setEditingProject] = useState<Project | null>(null)
  const [creatingProject, setCreatingProject] = useState(false)
  const [projectsReloadKey, setProjectsReloadKey] = useState(0)
  const fetchProjects = () => setProjectsReloadKey((key) => key + 1)

  useEffect(() => {
    let cancelled = false
    fetch("/api/projects")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && Array.isArray(data)) setProjects(data)
      })
      .catch((error) => console.error("[v0] Failed to fetch projects:", error))
    return () => {
      cancelled = true
    }
  }, [projectsReloadKey])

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

  useEffect(() => {
    let cancelled = false
    fetch("/api/posts")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setPosts(data)
      })
      .catch((error) => console.error("[v0] Failed to fetch posts:", error))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    )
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
          <TabsContent value="posts" className="mt-6">
            <PostList posts={posts} onEdit={setEditing} onDelete={handleDelete} />
          </TabsContent>
          <TabsContent value="projects" className="mt-6">
            <ProjectList
              projects={projects}
              onEdit={setEditingProject}
              onDelete={handleDeleteProject}
              onTogglePublished={handleTogglePublished}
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
