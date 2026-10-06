"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Sparkles, Wand2 } from "lucide-react"
import { Switch } from "@/components/ui/switch"
import { useToast } from "@/hooks/use-toast"
import { TranslationManager } from "@/components/translation-manager"

export interface PostEditorData {
  id?: string
  title: string
  content: string
  excerpt: string
  published: boolean
}

interface PostEditorProps {
  initialData?: {
    id?: string
    title: string
    content: string
    excerpt: string
    published: boolean
  }
  onSave: (data: PostEditorData) => Promise<void>
  onCancel: () => void
}

export function PostEditor({ initialData, onSave, onCancel }: PostEditorProps) {
  const [title, setTitle] = useState(initialData?.title || "")
  const [content, setContent] = useState(initialData?.content || "")
  const [excerpt, setExcerpt] = useState(initialData?.excerpt || "")
  const [published, setPublished] = useState(initialData?.published || false)
  const [generating, setGenerating] = useState(false)
  const [enhancing, setEnhancing] = useState(false)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()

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

      console.log("[v0] Generating content:", { type, prompt: prompt.substring(0, 100) })

      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, type }),
      })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || "Failed to generate content")
      }

      const data = await res.json()

      if (type === "title") setTitle(data.text)
      else if (type === "excerpt") setExcerpt(data.text)
      else setContent(data.text)

      toast({
        title: "Success",
        description: `${type.charAt(0).toUpperCase() + type.slice(1)} generated successfully!`,
      })
    } catch (error) {
      console.error("[v0] Generation error:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate content",
        variant: "destructive",
      })
    } finally {
      setGenerating(false)
    }
  }

  const enhanceContent = async (type: "improve" | "expand" | "simplify") => {
    if (!content) {
      toast({
        title: "Error",
        description: "Please add some content first",
        variant: "destructive",
      })
      return
    }

    setEnhancing(true)
    try {
      console.log("[v0] Enhancing content:", { type })

      const res = await fetch("/api/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, type }),
      })

      if (!res.ok) {
        const error = await res.json()
        throw new Error(error.error || "Failed to enhance content")
      }

      const data = await res.json()
      setContent(data.text)

      toast({
        title: "Success",
        description: "Content enhanced successfully!",
      })
    } catch (error) {
      console.error("[v0] Enhancement error:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to enhance content",
        variant: "destructive",
      })
    } finally {
      setEnhancing(false)
    }
  }

  const handleSave = async () => {
    if (!title || !content) {
      toast({
        title: "Error",
        description: "Title and content are required",
        variant: "destructive",
      })
      return
    }

    setSaving(true)
    try {
      console.log("[v0] Saving post:", { title, published })
      await onSave({
        id: initialData?.id,
        title,
        content,
        excerpt,
        published,
      })
      toast({
        title: "Success",
        description: "Post saved successfully!",
      })
    } catch (error) {
      console.error("[v0] Save error:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save post",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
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
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => generateContent("content")}
                  disabled={generating || enhancing || !title}
                >
                  <Sparkles className="h-4 w-4 mr-1" />
                  AI Generate
                </Button>
              </div>
            </div>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your post content in markdown..."
              rows={15}
              className="font-mono"
            />
            <div className="flex gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={() => enhanceContent("improve")}
                disabled={generating || enhancing || !content}
              >
                <Wand2 className="h-4 w-4 mr-1" />
                {enhancing ? "Enhancing..." : "Improve with Gemini"}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => enhanceContent("expand")}
                disabled={generating || enhancing || !content}
              >
                <Wand2 className="h-4 w-4 mr-1" />
                Expand
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => enhanceContent("simplify")}
                disabled={generating || enhancing || !content}
              >
                <Wand2 className="h-4 w-4 mr-1" />
                Simplify
              </Button>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <Switch id="published" checked={published} onCheckedChange={setPublished} />
            <Label htmlFor="published">Published</Label>
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSave} disabled={saving || generating || enhancing}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Post
            </Button>
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </CardContent>
      </Card>

      {initialData?.id && (
        <TranslationManager
          postId={initialData.id}
          originalTitle={title}
          originalContent={content}
          originalExcerpt={excerpt}
        />
      )}
    </div>
  )
}
