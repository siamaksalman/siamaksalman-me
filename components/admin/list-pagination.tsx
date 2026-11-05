"use client"

import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"

interface ListPaginationProps {
  noun: string
  page: number
  totalPages: number
  total: number
  onPageChange: (page: number) => void
}

export function ListPagination({ noun, page, totalPages, total, onPageChange }: ListPaginationProps) {
  return (
    <nav aria-label={`${noun} pagination`} className="flex items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        Page {page} of {totalPages} · {total} {total === 1 ? "item" : "items"}
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
          <ChevronLeft className="h-4 w-4 mr-1" />
          Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
          Next
          <ChevronRight className="h-4 w-4 ml-1" />
        </Button>
      </div>
    </nav>
  )
}
