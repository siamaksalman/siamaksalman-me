"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { ArrowRight, Pencil, Trash2 } from "lucide-react"

import type { RedirectRow } from "@/lib/redirects-db"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

interface FormState {
  source_path: string
  destination: string
  permanent: boolean
  enabled: boolean
  match_prefix: boolean
}

const EMPTY_FORM: FormState = { source_path: "", destination: "", permanent: true, enabled: true, match_prefix: false }

function prefixExample(source: string, destination: string) {
  const trim = (v: string, fallback: string) => v.trim().replace(/\/+$/, "") || fallback
  return `${trim(source, "/old")}/anything \u2192 ${trim(destination, "/new")}/anything`
}

async function readError(res: Response, fallback: string) {
  try {
    const data = await res.json()
    return typeof data?.error === "string" ? data.error : fallback
  } catch {
    return fallback
  }
}

export function RedirectsManager() {
  const [rows, setRows] = useState<RedirectRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [error, setError] = useState("")
  const [form, setForm] = useState<FormState>(EMPTY_FORM)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const reload = useCallback(() => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let cancelled = false
    fetch("/api/redirects")
      .then(async (res) => {
        if (!res.ok) throw new Error(await readError(res, "Failed to load redirects"))
        return res.json()
      })
      .then((data: RedirectRow[]) => {
        if (!cancelled) {
          setRows(data)
          setLoadError("")
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Failed to load redirects")
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  function resetForm() {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setError("")
  }

  function startEdit(row: RedirectRow) {
    setEditingId(row.id)
    setForm({
      source_path: row.source_path,
      destination: row.destination,
      permanent: row.permanent,
      enabled: row.enabled,
      match_prefix: row.match_prefix === true,
    })
    setError("")
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError("")
    setSaving(true)
    try {
      const res = await fetch(editingId ? `/api/redirects/${editingId}` : "/api/redirects", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) throw new Error(await readError(res, "Failed to save redirect"))
      resetForm()
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save redirect")
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(row: RedirectRow, enabled: boolean) {
    setError("")
    setBusyId(row.id)
    try {
      const res = await fetch(`/api/redirects/${row.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source_path: row.source_path,
          destination: row.destination,
          permanent: row.permanent,
          enabled,
          match_prefix: row.match_prefix === true,
        }),
      })
      if (!res.ok) throw new Error(await readError(res, "Failed to update redirect"))
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update redirect")
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    setError("")
    setBusyId(id)
    try {
      const res = await fetch(`/api/redirects/${id}`, { method: "DELETE" })
      if (!res.ok) throw new Error(await readError(res, "Failed to delete redirect"))
      setConfirmingId(null)
      if (editingId === id) resetForm()
      reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete redirect")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="space-y-6">
      <p className="text-sm text-neutral-500">
        Changes can take up to ~30 seconds to take effect. Browsers cache permanent (308) redirects, so editing or
        disabling one may not reach returning visitors.
      </p>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-neutral-200 shadow-sm px-6 py-5 space-y-4"
      >
        <h2 className="text-base font-semibold text-neutral-900">{editingId ? "Edit redirect" : "Add redirect"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="redirect-source" className="text-sm font-medium text-neutral-700">
              Source path
            </Label>
            <Input
              id="redirect-source"
              value={form.source_path}
              onChange={(e) => setForm({ ...form, source_path: e.target.value })}
              placeholder="/old-page"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="redirect-destination" className="text-sm font-medium text-neutral-700">
              Destination
            </Label>
            <Input
              id="redirect-destination"
              value={form.destination}
              onChange={(e) => setForm({ ...form, destination: e.target.value })}
              placeholder="/new-page or https://example.com"
              required
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2">
            <Switch
              id="redirect-permanent"
              checked={form.permanent}
              onCheckedChange={(permanent) => setForm({ ...form, permanent })}
            />
            <Label htmlFor="redirect-permanent" className="text-sm text-neutral-700">
              Permanent (308){form.permanent ? "" : " - temporary (307)"}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="redirect-enabled"
              checked={form.enabled}
              onCheckedChange={(enabled) => setForm({ ...form, enabled })}
            />
            <Label htmlFor="redirect-enabled" className="text-sm text-neutral-700">
              Enabled
            </Label>
          </div>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Switch
              id="redirect-prefix"
              checked={form.match_prefix}
              onCheckedChange={(match_prefix) => setForm({ ...form, match_prefix })}
              aria-describedby="redirect-prefix-hint"
            />
            <Label htmlFor="redirect-prefix" className="text-sm text-neutral-700">
              Also redirect everything below this path
            </Label>
          </div>
          <p id="redirect-prefix-hint" className="text-xs text-neutral-500">
            Example: <code>{prefixExample(form.source_path, form.destination)}</code>
          </p>
        </div>

        {error && (
          <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          <Button
            type="submit"
            disabled={saving || !form.source_path.trim() || !form.destination.trim()}
            className="bg-neutral-900 hover:bg-neutral-700 text-white"
          >
            {saving ? "Saving..." : editingId ? "Save changes" : "Add redirect"}
          </Button>
          {editingId && (
            <Button type="button" variant="outline" onClick={resetForm}>
              Cancel
            </Button>
          )}
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-x-auto">
        {loading ? (
          <p className="px-6 py-6 text-sm text-neutral-400">Loading...</p>
        ) : loadError ? (
          <div className="px-6 py-6 space-y-3">
            <div role="alert" className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
              {loadError}
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setLoading(true)
                setLoadError("")
                reload()
              }}
            >
              Retry
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <p className="px-6 py-6 text-sm text-neutral-400">No redirects yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 text-left text-xs font-medium text-neutral-500">
                <th className="px-4 py-3">Redirect</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Enabled</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-neutral-100 last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <code className="text-xs break-all">{row.source_path}</code>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                      <code className="text-xs break-all">{row.destination}</code>
                      {row.match_prefix && (
                        <Badge variant="outline" className="shrink-0">
                          + subpaths
                        </Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={row.permanent ? "default" : "secondary"}>
                      {row.permanent ? "308 permanent" : "307 temporary"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Switch
                      checked={row.enabled}
                      disabled={busyId === row.id}
                      onCheckedChange={(enabled) => handleToggle(row, enabled)}
                      aria-label={`${row.enabled ? "Disable" : "Enable"} redirect from ${row.source_path}`}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      {confirmingId === row.id ? (
                        <>
                          <span className="text-xs text-neutral-600">Delete?</span>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={busyId === row.id}
                            onClick={() => handleDelete(row.id)}
                          >
                            Yes
                          </Button>
                          <Button type="button" variant="outline" size="sm" onClick={() => setConfirmingId(null)}>
                            No
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startEdit(row)}
                            aria-label={`Edit redirect from ${row.source_path}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setConfirmingId(row.id)}
                            aria-label={`Delete redirect from ${row.source_path}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </Button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
