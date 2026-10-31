"use client"

import type React from "react"
import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ArrowLeft, Lock, LockOpen, Eye, EyeOff, ShieldCheck, AlertTriangle } from "lucide-react"
import Link from "next/link"
import { ApiKeysCard } from "@/components/admin/api-keys-card"
import { OAuthConnectionsCard } from "@/components/admin/oauth-connections-card"

function PasswordStrength({ password }: { password: string }) {
  const checks = [
    { label: "8+ characters", pass: password.length >= 8 },
    { label: "Uppercase", pass: /[A-Z]/.test(password) },
    { label: "Number", pass: /\d/.test(password) },
    { label: "Symbol", pass: /[^A-Za-z0-9]/.test(password) },
  ]
  const score = checks.filter((c) => c.pass).length
  const colors = ["bg-red-500", "bg-orange-500", "bg-amber-400", "bg-emerald-500"]
  const labels = ["Weak", "Fair", "Good", "Strong"]

  if (!password) return null

  return (
    <div className="space-y-2 mt-1">
      <div className="flex gap-1">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${i < score ? colors[score - 1] : "bg-neutral-200"}`}
          />
        ))}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-3">
          {checks.map((c) => (
            <span
              key={c.label}
              className={`text-[10px] font-medium transition-colors ${c.pass ? "text-emerald-600" : "text-neutral-400"}`}
            >
              {c.label}
            </span>
          ))}
        </div>
        {score > 0 && (
          <span className={`text-[10px] font-semibold ${colors[score - 1].replace("bg-", "text-")}`}>
            {labels[score - 1]}
          </span>
        )}
      </div>
    </div>
  )
}

function FieldGroup({
  label,
  htmlFor,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor} className="text-sm font-medium text-neutral-700">
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-neutral-400">{hint}</p>}
      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}
    </div>
  )
}

export default function SettingsPage() {
  const [currentPassword, setCurrentPassword] = useState("")
  const [newUsername, setNewUsername] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitError, setSubmitError] = useState("")
  const [success, setSuccess] = useState(false)
  const [loading, setLoading] = useState(false)
  const [setupLocked, setSetupLocked] = useState<boolean | null>(null)
  const router = useRouter()

  useEffect(() => {
    fetch("/api/auth/status")
      .then((r) => r.json())
      .then((d) => setSetupLocked(d.setupLocked ?? false))
      .catch(() => setSetupLocked(false))
  }, [])

  const validate = useCallback(() => {
    const errors: Record<string, string> = {}
    if (!currentPassword) errors.currentPassword = "Required"
    if (!newUsername.trim()) errors.newUsername = "Username cannot be empty"
    if (newPassword.length < 6) errors.newPassword = "Min. 6 characters"
    if (newPassword !== confirmPassword) errors.confirmPassword = "Passwords don't match"
    setFieldErrors(errors)
    return Object.keys(errors).length === 0
  }, [currentPassword, newUsername, newPassword, confirmPassword])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError("")
    if (!validate()) return

    setLoading(true)
    try {
      const res = await fetch("/api/auth/change-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newUsername, newPassword }),
      })
      const data = await res.json()

      if (!res.ok) {
        if (res.status === 401) setFieldErrors((e) => ({ ...e, currentPassword: "Incorrect password" }))
        else setSubmitError(data.error || "Failed to update credentials")
        return
      }

      setSuccess(true)
      setSetupLocked(true)
      setTimeout(() => {
        router.push("/admin")
        router.refresh()
      }, 2000)
    } catch {
      setSubmitError("An error occurred. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-50">
      {/* Header */}
      <div className="border-b bg-white">
        <div className="container mx-auto px-4 py-4">
          <Link
            href="/admin"
            className="inline-flex items-center gap-2 text-sm text-neutral-500 hover:text-neutral-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Admin
          </Link>
        </div>
      </div>

      <div className="container mx-auto px-4 py-10 max-w-xl">

        {/* Security status banner */}
        <div className={`flex items-center gap-3 rounded-xl px-4 py-3 mb-8 border text-sm font-medium ${
          setupLocked
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-amber-50 border-amber-200 text-amber-800"
        }`}>
          {setupLocked ? (
            <Lock className="w-4 h-4 shrink-0" />
          ) : (
            <LockOpen className="w-4 h-4 shrink-0" />
          )}
          <div>
            {setupLocked === null ? (
              <span className="text-neutral-400">Loading security status...</span>
            ) : setupLocked ? (
              <>
                <span className="font-semibold">Setup locked</span>
                <span className="font-normal text-emerald-700"> — The setup endpoint is permanently disabled.</span>
              </>
            ) : (
              <>
                <span className="font-semibold">Setup unlocked</span>
                <span className="font-normal text-amber-700"> — Saving changes will permanently lock the setup endpoint.</span>
              </>
            )}
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">

          <div className="px-8 pt-8 pb-6 border-b border-neutral-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-neutral-900 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="text-base font-semibold text-neutral-900">Admin Credentials</h1>
                <p className="text-xs text-neutral-500 mt-0.5">Update your login username and password</p>
              </div>
            </div>
          </div>

          {success ? (
            <div className="px-8 py-12 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-5 h-5 text-emerald-600" />
              </div>
              <p className="font-semibold text-neutral-900">Credentials updated</p>
              <p className="text-sm text-neutral-500 mt-1">Redirecting to dashboard...</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="px-8 py-7 space-y-5">

              {/* Divider label */}
              <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest">Verify identity</p>

              <FieldGroup
                label="Current password"
                htmlFor="currentPassword"
                hint="Required to confirm your identity before making changes"
                error={fieldErrors.currentPassword}
              >
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrent ? "text" : "password"}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value)
                      setFieldErrors((err) => ({ ...err, currentPassword: "" }))
                    }}
                    placeholder="Your current password"
                    autoComplete="current-password"
                    className={`pr-10 ${fieldErrors.currentPassword ? "border-red-400 focus-visible:ring-red-300" : ""}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                    tabIndex={-1}
                  >
                    {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </FieldGroup>

              <div className="border-t border-neutral-100 pt-5">
                <p className="text-[11px] font-semibold text-neutral-400 uppercase tracking-widest mb-5">New credentials</p>

                <div className="space-y-5">
                  <FieldGroup
                    label="New username"
                    htmlFor="newUsername"
                    error={fieldErrors.newUsername}
                  >
                    <Input
                      id="newUsername"
                      type="text"
                      value={newUsername}
                      onChange={(e) => {
                        setNewUsername(e.target.value)
                        setFieldErrors((err) => ({ ...err, newUsername: "" }))
                      }}
                      placeholder="Choose a new username"
                      autoComplete="username"
                      className={fieldErrors.newUsername ? "border-red-400 focus-visible:ring-red-300" : ""}
                    />
                  </FieldGroup>

                  <FieldGroup
                    label="New password"
                    htmlFor="newPassword"
                    error={fieldErrors.newPassword}
                  >
                    <div className="relative">
                      <Input
                        id="newPassword"
                        type={showNew ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => {
                          setNewPassword(e.target.value)
                          setFieldErrors((err) => ({ ...err, newPassword: "" }))
                        }}
                        placeholder="Min. 6 characters"
                        autoComplete="new-password"
                        className={`pr-10 ${fieldErrors.newPassword ? "border-red-400 focus-visible:ring-red-300" : ""}`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNew((v) => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
                        tabIndex={-1}
                      >
                        {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <PasswordStrength password={newPassword} />
                  </FieldGroup>

                  <FieldGroup
                    label="Confirm password"
                    htmlFor="confirmPassword"
                    error={fieldErrors.confirmPassword}
                  >
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value)
                        setFieldErrors((err) => ({ ...err, confirmPassword: "" }))
                      }}
                      placeholder="Repeat new password"
                      autoComplete="new-password"
                      className={fieldErrors.confirmPassword ? "border-red-400 focus-visible:ring-red-300" : ""}
                    />
                  </FieldGroup>
                </div>
              </div>

              {!setupLocked && (
                <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-800">
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-amber-600" />
                  <span>Saving will <strong>permanently lock</strong> the setup endpoint. This cannot be undone.</span>
                </div>
              )}

              {submitError && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg text-sm">
                  {submitError}
                </div>
              )}

              <Button
                type="submit"
                className="w-full bg-neutral-900 hover:bg-neutral-700 text-white font-medium h-10"
                disabled={loading}
              >
                {loading ? "Updating..." : "Update Credentials"}
              </Button>
            </form>
          )}
        </div>

        <ApiKeysCard />
        <OAuthConnectionsCard />

        {/* Recovery link */}
        <p className="text-center text-xs text-neutral-400 mt-6">
          Locked out?{" "}
          <Link href="/recover" className="text-neutral-600 hover:text-neutral-900 underline underline-offset-2 transition-colors">
            Recover your account
          </Link>
        </p>
      </div>
    </div>
  )
}
