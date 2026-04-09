"use client"

import { useState, useEffect, useRef } from "react"

function stripMarkdown(md: string) {
  return md
    .replace(/#{1,6}\s+/g, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/`{1,3}[^`]*`{1,3}/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[-*+]\s+/gm, "")
    .replace(/^\d+\.\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .trim()
}

export function ListenButton({ content }: { content: string }) {
  const [playing, setPlaying] = useState(false)
  const [supported, setSupported] = useState(false)
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window)
    return () => { speechSynthesis.cancel() }
  }, [])

  const toggle = () => {
    if (playing) {
      speechSynthesis.cancel()
      setPlaying(false)
      return
    }

    const text = stripMarkdown(content)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.rate = 0.92
    utterance.pitch = 1
    utterance.onend = () => setPlaying(false)
    utterance.onerror = () => setPlaying(false)
    utteranceRef.current = utterance
    speechSynthesis.cancel()
    speechSynthesis.speak(utterance)
    setPlaying(true)
  }

  if (!supported) return null

  return (
    <button
      onClick={toggle}
      className="flex items-center gap-3 mb-10 group"
      aria-label={playing ? "Stop listening" : "Listen to this article"}
    >
      <span className="w-9 h-9 rounded-full border border-foreground flex items-center justify-center shrink-0 group-hover:bg-foreground group-hover:text-background transition-colors">
        {playing ? (
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor">
            <rect x="0" y="0" width="3" height="12" rx="1" />
            <rect x="7" y="0" width="3" height="12" rx="1" />
          </svg>
        ) : (
          <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" className="translate-x-0.5">
            <path d="M0 0 L10 6 L0 12 Z" />
          </svg>
        )}
      </span>
      <span className="font-mono text-xs tracking-widest uppercase text-muted-foreground group-hover:text-foreground transition-colors">
        {playing ? "Stop" : "Listen"}
      </span>
    </button>
  )
}
