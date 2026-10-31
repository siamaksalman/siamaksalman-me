"use client"

import { useCallback, useEffect, useState } from "react"
import { Plug } from "lucide-react"

import { Button } from "@/components/ui/button"

interface ConnectionRow {
  id: string
  name: string
  redirect_host: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never"
}

export function OAuthConnectionsCard() {
  const [connections, setConnections] = useState<ConnectionRow[]>([])
  const [loading, setLoading] = useState(true)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/admin/oauth-connections")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load connected apps")
        return res.json()
      })
      .then((data) => {
        if (!cancelled) setConnections(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load connected apps")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function handleRevoke(id: string) {
    if (confirmingId !== id) {
      setConfirmingId(id)
      return
    }
    setError("")
    try {
      const res = await fetch(`/api/admin/oauth-connections/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to revoke connection")
      setConfirmingId(null)
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke connection")
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden mt-8">
      <div className="px-8 pt-8 pb-6 border-b border-neutral-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-neutral-900 flex items-center justify-center">
            <Plug className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-neutral-900">Connected apps</h2>
            <p className="text-xs text-neutral-500">Clients connected to the MCP server through OAuth (e.g. Grok, pi).</p>
          </div>
        </div>
      </div>

      <div className="px-8 py-6 space-y-4">
        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}

        <div className="space-y-2">
          {loading && <p className="text-sm text-neutral-400">Loading...</p>}
          {!loading && !error && connections.length === 0 && (
            <p className="text-sm text-neutral-400">No connected apps yet. Connect a client with OAuth to see it here.</p>
          )}
          {connections.map((connection) => (
            <div
              key={connection.id}
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                connection.revoked_at ? "border-neutral-100 bg-neutral-50 text-neutral-400" : "border-neutral-200"
              }`}
            >
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {connection.name} {connection.revoked_at && <span className="text-xs font-normal">(revoked)</span>}
                </p>
                <p className="text-xs text-neutral-500">
                  <code>{connection.redirect_host}</code> · connected {formatDate(connection.created_at)} · last used{" "}
                  {formatDate(connection.last_used_at)}
                </p>
              </div>
              {!connection.revoked_at && (
                <Button
                  type="button"
                  variant={confirmingId === connection.id ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => handleRevoke(connection.id)}
                  onBlur={() => setConfirmingId(null)}
                >
                  {confirmingId === connection.id ? "Confirm revoke" : "Revoke"}
                </Button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
