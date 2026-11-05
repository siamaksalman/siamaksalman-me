"use client"

import type { Project } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { ExternalLink, Eye, EyeOff, GitBranch, ImageIcon, Pencil, Trash2 } from "lucide-react"

interface ProjectListProps {
  projects: Project[]
  onEdit: (project: Project) => void
  onDelete: (id: string) => void
  onTogglePublished: (project: Project) => void
}

export function ProjectList({ projects, onEdit, onDelete, onTogglePublished }: ProjectListProps) {
  return (
    <div className="space-y-4">
      {projects.map((project) => (
        <Card key={project.id}>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <CardTitle>{project.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{project.tagline}</p>
              </div>
              <Badge variant={project.published ? "default" : "secondary"}>
                {project.published ? "Published" : "Draft"}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Order {project.sort_order}</span>
              <span>•</span>
              <span className="truncate">{project.url}</span>
              <span>•</span>
              <span>Updated {new Date(project.updated_at).toLocaleDateString()}</span>
              {project.image_url && (
                <span title="Has image" aria-label="Has image" role="img">
                  <ImageIcon className="h-4 w-4" />
                </span>
              )}
              {project.repo_url && (
                <span title="Has repo link" aria-label="Has repo link" role="img">
                  <GitBranch className="h-4 w-4" />
                </span>
              )}
              <div className="ml-auto flex gap-2">
                {project.published && (
                  <Button variant="ghost" size="sm" asChild>
                    <a
                      href={`/projects/${project.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${project.name} (opens in a new tab)`}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onTogglePublished(project)}
                  aria-label={project.published ? "Unpublish project" : "Publish project"}
                  title={project.published ? "Unpublish" : "Publish"}
                >
                  {project.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onEdit(project)} aria-label="Edit project">
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onDelete(project.id)} aria-label="Delete project">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
