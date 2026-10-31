"use client"

import { useState } from "react"
import type { Project } from "@/lib/types"
import type { CreateProjectInput } from "@/lib/projects"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2 } from "lucide-react"

interface ProjectEditorProps {
  initialData?: Project
  onSave: (data: CreateProjectInput) => Promise<string | null>
  onCancel: () => void
}

export function ProjectEditor({ initialData, onSave, onCancel }: ProjectEditorProps) {
  const [name, setName] = useState(initialData?.name ?? "")
  const [slug, setSlug] = useState(initialData?.slug ?? "")
  const [tagline, setTagline] = useState(initialData?.tagline ?? "")
  const [description, setDescription] = useState(initialData?.description ?? "")
  const [url, setUrl] = useState(initialData?.url ?? "")
  const [imageUrl, setImageUrl] = useState(initialData?.image_url ?? "")
  const [repoUrl, setRepoUrl] = useState(initialData?.repo_url ?? "")
  const [sortOrder, setSortOrder] = useState(String(initialData?.sort_order ?? 0))
  const [published, setPublished] = useState(initialData?.published ?? false)
  const [seoTitle, setSeoTitle] = useState(initialData?.seo_title ?? "")
  const [seoDescription, setSeoDescription] = useState(initialData?.seo_description ?? "")
  const [seoKeywords, setSeoKeywords] = useState((initialData?.seo_keywords ?? []).join(", "))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSave = async () => {
    if (!name.trim() || !description.trim() || !url.trim()) {
      setError("Name, description and URL are required")
      return
    }
    const order = Number(sortOrder)
    if (!Number.isInteger(order)) {
      setError("Order must be a whole number")
      return
    }

    const keywords = seoKeywords
      .split(",")
      .map((k) => k.trim())
      .filter(Boolean)

    const data: CreateProjectInput = {
      name,
      tagline,
      description,
      url,
      image_url: imageUrl.trim() || null,
      repo_url: repoUrl.trim() || null,
      sort_order: order,
      published,
      seo_title: seoTitle || null,
      seo_description: seoDescription || null,
      seo_keywords: keywords.length > 0 ? keywords : null,
    }
    if (slug.trim()) data.slug = slug

    setSaving(true)
    setError(null)
    try {
      const message = await onSave(data)
      if (message) setError(message)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save project")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{initialData ? "Edit Project" : "Create New Project"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="space-y-2">
          <Label htmlFor="project-name">Name</Label>
          <Input id="project-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-slug">Slug (optional)</Label>
          <Input
            id="project-slug"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="Generated from the name if empty"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-tagline">Tagline</Label>
          <Input id="project-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={200} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-description">Description (Markdown)</Label>
          <Textarea
            id="project-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={10}
            className="font-mono"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-url">URL</Label>
          <Input id="project-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-image">Image URL</Label>
          <Input id="project-image" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-repo">Repository URL</Label>
          <Input id="project-repo" value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-order">Sort order</Label>
          <Input
            id="project-order"
            type="number"
            step={1}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-seo-title">SEO title (max 60)</Label>
          <Input id="project-seo-title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} maxLength={60} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-seo-description">SEO description (max 160)</Label>
          <Textarea
            id="project-seo-description"
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            rows={2}
            maxLength={160}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="project-seo-keywords">SEO keywords (comma-separated, max 10)</Label>
          <Input id="project-seo-keywords" value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} />
        </div>

        <div className="flex items-center space-x-2">
          <Switch id="project-published" checked={published} onCheckedChange={setPublished} />
          <Label htmlFor="project-published">Published</Label>
        </div>

        <div className="flex gap-2">
          <Button onClick={handleSave} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Project
          </Button>
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
