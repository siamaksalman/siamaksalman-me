"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card } from "@/components/ui/card"

// Same-origin paths only, so ?next= can't bounce a login to another site.
function safeNextPath() {
  const next = new URLSearchParams(window.location.search).get("next")
  if (!next || /[\x00-\x1f\\]/.test(next)) return null
  try {
    const url = new URL(next, window.location.origin)
    if (url.origin !== window.location.origin) return null
    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}

export default function LoginPage() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [setupLoading, setSetupLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "Login failed")
        return
      }

      router.push(safeNextPath() ?? "/admin")
      router.refresh()
    } catch {
      setError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const handleSetup = async () => {
    setError("")
    setSetupLoading(true)

    try {
      const res = await fetch("/api/setup", {
        method: "POST",
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "Setup failed")
        return
      }

      setError("")
      alert(`Default admin user created! Username: admin\nTemporary password: ${data.temporaryPassword}`)
    } catch {
      setError("Setup failed. Please try again.")
    } finally {
      setSetupLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 p-4">
      <Card className="w-full max-w-md p-8">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold mb-2">Admin Login</h1>
          <p className="text-sm text-neutral-600">Enter your credentials to access the admin panel</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="username">Username</Label>
            <Input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter username"
              required
              autoComplete="username"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              required
              autoComplete="current-password"
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded text-sm">{error}</div>
          )}

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </Button>

          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded text-sm space-y-2">
            <p className="font-medium text-blue-900">Default Credentials:</p>
            <p className="text-blue-700">Username: admin</p>
            <p className="text-blue-700">Password: generated during setup</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full mt-2 bg-transparent"
              onClick={handleSetup}
              disabled={setupLoading}
            >
              {setupLoading ? "Setting up..." : "First time? Click to setup admin user"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
