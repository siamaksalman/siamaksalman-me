"use client"

import { useCallback, useEffect, useState } from "react"
import type { AdminListQuery, AdminPage, AdminStatus } from "@/lib/admin-list-utils"

type Result<T> = { key: string; data?: AdminPage<T>; error?: string }

/**
 * Server-paged list state for an admin tab. Stale responses are aborted; the server clamps the
 * page, so when a delete empties the last page the response carries the page to step back to.
 */
export function useAdminList<T>(endpoint: string) {
  const [query, setQuery] = useState<AdminListQuery>({ page: 1, q: "", status: "all" })
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState<Result<T> | null>(null)

  const params = new URLSearchParams({ page: String(query.page), status: query.status })
  if (query.q) params.set("q", query.q)
  const key = `${params.toString()}#${reloadKey}`

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${endpoint}?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`)
        return (await res.json()) as AdminPage<T>
      })
      .then((data) => {
        if (controller.signal.aborted) return
        setResult({ key, data })
        setQuery((prev) => (prev.page === data.page ? prev : { ...prev, page: data.page }))
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error("[v0] Failed to fetch list:", error)
        setResult({ key, error: error instanceof Error ? error.message : "Failed to load" })
      })
    return () => controller.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint, key])

  const setQ = useCallback((q: string) => setQuery((p) => (p.q === q ? p : { ...p, q, page: 1 })), [])
  const setStatus = useCallback((status: AdminStatus) => setQuery((p) => (p.status === status ? p : { ...p, status, page: 1 })), [])
  const setPage = useCallback((page: number) => setQuery((p) => ({ ...p, page })), [])
  const reload = useCallback(() => setReloadKey((k) => k + 1), [])

  return {
    ...query,
    data: result?.data ?? null,
    error: result?.key === key ? (result.error ?? null) : null,
    loading: result?.key !== key,
    setQ,
    setStatus,
    setPage,
    reload,
  }
}
