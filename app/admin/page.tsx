"use client"

import { useEffect, useState } from "react"
import type { Post } from "@/lib/types"
import { PostEditor, type PostEditorData } from "@/components/post-editor"
import { PostList } from "@/components/post-list"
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

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Admin Dashboard</h1>
            <p className="text-sm text-muted-foreground mt-1">Manage your blog posts</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setCreating(true)}>
              <Plus className="h-4 w-4 mr-2" />
              New Post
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
        <PostList posts={posts} onEdit={setEditing} onDelete={handleDelete} />
      </div>
    </div>
  )
}
