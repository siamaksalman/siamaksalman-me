"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Sparkles } from "lucide-react"
import { Switch } from "@/components/ui/switch"

interface PostEditorProps {
  initialData?: {
    id?: string
    title: string
    content: string
    excerpt: string
    published: boolean
  }
  onSave: (data: any) => Promise<void>
  onCancel: () => void
}

export function PostEditor({ initialData, onSave, onCancel }: PostEditorProps) {
  const [title, setTitle] = useState(initialData?.title || "")
  const [content, setContent] = useState(initialData?.content || "")
  const [excerpt, setExcerpt] = useState(initialData?.excerpt || "")
  const [published, setPublished] = useState(initialData?.published || false)
  const [generating, setGenerating] = useState(false)
  const [saving, setSaving] = useState(false)

  const generateContent = async (type: "title" | "excerpt" | "content") => {
    setGenerating(true)
    try {
      let prompt = ""
      if (type === "title") {
        prompt = content || "Generate a blog title"
      } else if (type === "excerpt") {
        prompt = `Create an excerpt for this blog post:\n\n${title}\n\n${content}`
      } else {
        prompt = `Write a detailed blog post about: ${title}`
      }

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, type }),
      })

      const data = await res.json()
      if (type === "title") setTitle(data.text)
      else if (type === "excerpt") setExcerpt(data.text)
      else setContent(data.text)
    } catch (error) {
      console.error("[v0] Generation error:", error)
    } finally {
      setGenerating(false)
    }
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await onSave({ title, content, excerpt, published })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{initialData?.id ? "Edit Post" : "Create New Post"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="title">Title</Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => generateContent("title")}
              disabled={generating || !content}
            >
              <Sparkles className="h-4 w-4 mr-1" />
              AI Generate
            </Button>
          </div>
          <Input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Enter post title..."
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="excerpt">Excerpt</Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => generateContent("excerpt")}
              disabled={generating || !title || !content}
            >
              <Sparkles className="h-4 w-4 mr-1" />
              AI Generate
            </Button>
          </div>
          <Textarea
            id="excerpt"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="Brief description of the post..."
            rows={3}
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="content">Content (Markdown)</Label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => generateContent("content")}
              disabled={generating || !title}
            >
              <Sparkles className="h-4 w-4 mr-1" />
              AI Generate
            </Button>
          </div>
          <Textarea
            id="content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write your post content in markdown..."
            rows={15}
            className="font-mono"
          />
        </div>

        <div className="flex items-center space-x-2">
          <Switch id="published" checked={published} onCheckedChange={setPublished} />
          <Label htmlFor="published">Published</Label>
        </div>

        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={saving || generating}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Post
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
