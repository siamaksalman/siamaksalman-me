"use client"

import { useState, type FormEvent } from "react"

type Status = "idle" | "submitting" | "success" | "error"

export function NewsletterForm() {
  const [email, setEmail] = useState("")
  const [website, setWebsite] = useState("")
  const [status, setStatus] = useState<Status>("idle")
  const [message, setMessage] = useState("")

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (status === "submitting") return
    setStatus("submitting")
    setMessage("")
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, website }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus("error")
        setMessage(data.error ?? "Something went wrong, please try again")
        return
      }
      setStatus("success")
      setMessage("Thanks — you're subscribed.")
      setEmail("")
    } catch {
      setStatus("error")
      setMessage("Network error, please try again")
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-sm">
      <div className="flex items-end gap-4">
        <input
          type="email"
          name="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="email"
          placeholder="your email"
          aria-label="Your email address"
          className="flex-1 border-b border-border bg-transparent text-sm py-2 outline-none placeholder:text-muted-foreground/40 focus:border-foreground transition-colors"
        />
        {/* Honeypot: hidden from users and assistive tech. */}
        <input
          type="text"
          name="website"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <button
          type="submit"
          disabled={status === "submitting"}
          className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-5 py-2 hover:bg-foreground hover:text-background transition-colors shrink-0 disabled:opacity-50"
        >
          {status === "submitting" ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      <p role="status" aria-live="polite" className={`mt-3 text-xs min-h-4 ${status === "error" ? "text-destructive" : "text-muted-foreground"}`}>
        {message}
      </p>
    </form>
  )
}
