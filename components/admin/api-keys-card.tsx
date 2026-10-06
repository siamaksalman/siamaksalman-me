"use client"

import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent } from "react"
import { Check, Copy, KeyRound } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface ApiKeyRow {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleString() : "Never"
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} className="shrink-0" aria-label={label}>
      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </Button>
  )
}

export function ApiKeysCard() {
  const [keys, setKeys] = useState<ApiKeyRow[]>([])
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)
  const [newKey, setNewKey] = useState<string | null>(null)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  )
  const endpoint = `${origin || "https://<your-site>"}/api/mcp`

  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/admin/api-keys")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load API keys")
        return res.json()
      })
      .then((data) => {
        if (!cancelled) setKeys(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load API keys")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  async function handleCreate(event: FormEvent) {
    event.preventDefault()
    setError("")
    setCreating(true)
    try {
      const res = await fetch("/api/admin/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create API key")
      setNewKey(data.key)
      setName("")
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create API key")
    } finally {
      setCreating(false)
    }
  }

  async function handleRevoke(id: string) {
    if (confirmingId !== id) {
      setConfirmingId(id)
      return
    }
    setError("")
    try {
      const res = await fetch(`/api/admin/api-keys/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error((await res.json()).error || "Failed to revoke API key")
      setConfirmingId(null)
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke API key")
    }
  }

  const command = `claude mcp add --transport http blog ${endpoint} --header "Authorization: Bearer ${newKey ?? "<your-key>"}"`

  return (
    <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden mt-8">
      <div className="px-8 pt-8 pb-6 border-b border-neutral-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-neutral-900 flex items-center justify-center">
            <KeyRound className="w-4 h-4 text-white" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-neutral-900">API Keys</h2>
            <p className="text-xs text-neutral-500">Let agents publish posts through the MCP server.</p>
          </div>
        </div>
      </div>

      <div className="px-8 py-6 space-y-6">
        <form onSubmit={handleCreate} className="flex items-end gap-3">
          <div className="flex-1 space-y-1.5">
            <Label htmlFor="api-key-name" className="text-sm font-medium text-neutral-700">
              Key name
            </Label>
            <Input
              id="api-key-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Claude Code laptop"
              maxLength={80}
              required
            />
          </div>
          <Button type="submit" disabled={creating || !name.trim()} className="bg-neutral-900 hover:bg-neutral-700 text-white">
            {creating ? "Creating..." : "Create key"}
          </Button>
        </form>

        {newKey && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 space-y-2">
            <p className="text-xs font-medium text-amber-800">Copy this key now. It won&apos;t be shown again.</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 break-all rounded bg-white border border-amber-200 px-2 py-1.5 text-xs">{newKey}</code>
              <CopyButton value={newKey} label="Copy API key" />
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={() => setNewKey(null)}>
              I&apos;ve saved it
            </Button>
          </div>
        )}

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">{error}</div>
        )}

        <div className="space-y-2">
          {loading && <p className="text-sm text-neutral-400">Loading...</p>}
          {!loading && keys.length === 0 && <p className="text-sm text-neutral-400">No API keys yet.</p>}
          {keys.map((key) => (
            <div
              key={key.id}
              className={`flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                key.revoked_at ? "border-neutral-100 bg-neutral-50 text-neutral-400" : "border-neutral-200"
              }`}
            >
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {key.name} {key.revoked_at && <span className="text-xs font-normal">(revoked)</span>}
                </p>
                <p className="text-xs text-neutral-500">
                  <code>{key.key_prefix}…</code> · created {formatDate(key.created_at)} · last used {formatDate(key.last_used_at)}
                </p>
              </div>
              {!key.revoked_at && (
                <Button
                  type="button"
                  variant={confirmingId === key.id ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => handleRevoke(key.id)}
                  onBlur={() => setConfirmingId(null)}
                >
                  {confirmingId === key.id ? "Confirm revoke" : "Revoke"}
                </Button>
              )}
            </div>
          ))}
        </div>

        <div className="border-t border-neutral-100 pt-5 space-y-2">
          <p className="text-xs font-medium text-neutral-700">MCP endpoint</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 break-all rounded bg-neutral-50 border px-2 py-1.5 text-xs">{endpoint}</code>
            <CopyButton value={endpoint} label="Copy MCP endpoint" />
          </div>
          <p className="text-xs font-medium text-neutral-700 pt-2">Add to Claude Code</p>
          <div className="flex items-start gap-2">
            <code className="flex-1 break-all rounded bg-neutral-50 border px-2 py-1.5 text-xs">{command}</code>
            <CopyButton value={command} label="Copy command" />
          </div>
        </div>
      </div>
    </div>
  )
}
