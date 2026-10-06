"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { KeyRound, ShieldAlert } from "lucide-react"

export default function RecoverPage() {
  const [recoveryQuestion, setRecoveryQuestion] = useState<string | null>(null)
  const [answer, setAnswer] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const router = useRouter()

  useEffect(() => {
    fetch("/api/auth/recover")
      .then((res) => res.json())
      .then((data) => {
        if (data.recoveryQuestion) setRecoveryQuestion(data.recoveryQuestion)
        else setError("No recovery question has been configured for this account.")
      })
      .catch(() => setError("Failed to load recovery information."))
      .finally(() => setLoading(false))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match")
      return
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters")
      return
    }

    setSubmitting(true)

    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer, newPassword }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || "Recovery failed. Please try again.")
        return
      }

      router.push("/admin")
    } catch {
      setError("An error occurred. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="flex items-center gap-2 text-white">
            <KeyRound className="w-6 h-6 text-amber-400" />
            <span className="text-lg font-semibold">Account Recovery</span>
          </div>
        </div>

        <Card className="bg-neutral-900 border-neutral-800 text-white">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl">Recover your account</CardTitle>
            <CardDescription className="text-neutral-400">
              Answer your security question to reset your password.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {loading ? (
              <div className="py-8 text-center text-neutral-500 text-sm">Loading recovery information...</div>
            ) : error && !recoveryQuestion ? (
              <div className="flex items-start gap-3 bg-red-950/40 border border-red-900 rounded-lg p-4">
                <ShieldAlert className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <p className="text-sm text-red-300">{error}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {recoveryQuestion && (
                  <div className="rounded-lg bg-neutral-800 border border-neutral-700 px-4 py-3">
                    <p className="text-xs text-neutral-400 mb-1">Security question</p>
                    <p className="text-sm font-medium text-white">{recoveryQuestion}</p>
                  </div>
                )}

                <div className="space-y-2">
                  <Label htmlFor="answer" className="text-neutral-300">Your answer</Label>
                  <Input
                    id="answer"
                    type="text"
                    value={answer}
                    onChange={(e) => setAnswer(e.target.value)}
                    placeholder="Enter your answer"
                    required
                    autoComplete="off"
                    className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-amber-500"
                  />
                  <p className="text-xs text-neutral-500">Answer is case-insensitive</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="newPassword" className="text-neutral-300">New password</Label>
                  <Input
                    id="newPassword"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min. 6 characters"
                    required
                    autoComplete="new-password"
                    className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-amber-500"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirmPassword" className="text-neutral-300">Confirm password</Label>
                  <Input
                    id="confirmPassword"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                    required
                    autoComplete="new-password"
                    className="bg-neutral-800 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-amber-500"
                  />
                </div>

                {error && (
                  <div className="bg-red-950/40 border border-red-900 text-red-300 px-4 py-3 rounded-lg text-sm">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full bg-amber-500 hover:bg-amber-400 text-black font-semibold"
                  disabled={submitting}
                >
                  {submitting ? "Recovering..." : "Reset Password"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-neutral-600 text-xs mt-6">
          Remember your password?{" "}
          <Link href="/login" className="text-neutral-400 hover:text-white transition-colors">
            Back to login
          </Link>
        </p>
      </div>
    </div>
  )
}
