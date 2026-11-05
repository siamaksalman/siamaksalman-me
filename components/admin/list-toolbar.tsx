"use client"

import { useEffect, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { AdminStatus } from "@/lib/admin-list-utils"

const DEBOUNCE_MS = 300

interface ListToolbarProps {
  /** Plural noun used in labels, e.g. "posts". */
  noun: string
  q: string
  onQChange: (q: string) => void
  status: AdminStatus
  onStatusChange: (status: AdminStatus) => void
}

export function ListToolbar({ noun, q, onQChange, status, onStatusChange }: ListToolbarProps) {
  const [draft, setDraft] = useState(q)

  useEffect(() => {
    if (draft.trim() === q) return
    const timer = setTimeout(() => onQChange(draft.trim()), DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [draft, q, onQChange])

  return (
    <div className="flex flex-col gap-2 sm:flex-row" role="search">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Search ${noun}...`}
          aria-label={`Search ${noun}`}
          className="pl-9"
        />
      </div>
      <Select value={status} onValueChange={(v) => onStatusChange(v as AdminStatus)}>
        <SelectTrigger className="w-full sm:w-40" aria-label={`Filter ${noun} by status`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All</SelectItem>
          <SelectItem value="published">Published</SelectItem>
          <SelectItem value="draft">Drafts</SelectItem>
        </SelectContent>
      </Select>
    </div>
  )
}
