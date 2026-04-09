"use client"

import { useState, useRef } from "react"
import { SpiralLoader } from "@/components/spiral-loader"

function stripMarkdown(md: string): string {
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

// Cached across renders — model only loads once per browser session
let ttsPromise: Promise<unknown> | null = null

async function loadTTS() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      // Point to hf-mirror.com — public HuggingFace mirror, no auth required
      const { env } = await import("@huggingface/transformers")
      env.remoteHost = "https://hf-mirror.com/"
      const { KokoroTTS } = await import("kokoro-js")
      return KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0", {
        dtype: "q4", // smallest quantization — ~80 MB download
      })
    })()
  }
  return ttsPromise as Promise<{
    generate: (text: string, opts: { voice: string }) => Promise<{ audio: Float32Array; sampling_rate: number }>
  }>
}

type Status = "idle" | "confirming" | "loading" | "playing"

export function ListenButton({ content }: { content: string }) {
  const [status, setStatus] = useState<Status>("idle")
  const audioRef = useRef<{ source: AudioBufferSourceNode; ctx: AudioContext } | null>(null)

  const stop = () => {
    if (audioRef.current) {
      try { audioRef.current.source.stop() } catch {}
      try { audioRef.current.ctx.close() } catch {}
      audioRef.current = null
    }
    setStatus("idle")
  }

  const generate = async () => {
    setStatus("loading")
    try {
      const tts = await loadTTS()
      const text = stripMarkdown(content)
      const result = await tts.generate(text, { voice: "af_heart" })

      const audioCtx = new AudioContext()
      const buffer = audioCtx.createBuffer(1, result.audio.length, result.sampling_rate)
      buffer.copyToChannel(result.audio, 0)

      const source = audioCtx.createBufferSource()
      source.buffer = buffer
      source.connect(audioCtx.destination)
      source.onended = () => { setStatus("idle"); audioRef.current = null }
      source.start()
      audioRef.current = { source, ctx: audioCtx }
      setStatus("playing")
    } catch (err) {
      console.error("Kokoro TTS error:", err)
      setStatus("idle")
    }
  }

  // Loading state — show spiral animation instead of the button
  if (status === "loading") {
    return (
      <div className="flex flex-col items-start gap-2 mb-10 animate-fade-up">
        <SpiralLoader size={72} />
        <span className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground">
          Preparing model…
        </span>
      </div>
    )
  }

  return (
    <div className="mb-10">
      <button
        onClick={() => {
          if (status === "idle") setStatus("confirming")
          else if (status === "confirming") setStatus("idle")
          else if (status === "playing") stop()
        }}
        className="flex items-center gap-3 group"
        aria-label={status === "playing" ? "Stop" : "Listen to this article"}
      >
        <span className="w-9 h-9 rounded-full border border-foreground flex items-center justify-center shrink-0 group-hover:bg-foreground group-hover:text-background transition-colors">
          {status === "playing" ? (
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
          {status === "playing" ? "Stop" : "Listen"}
        </span>
      </button>

      {/* Consent prompt — only shown after first click */}
      {status === "confirming" && (
        <div className="mt-3 ml-12 animate-fade-up">
          <p className="text-xs text-muted-foreground mb-3 leading-relaxed max-w-xs">
            Uses a free AI voice model (~80 MB) that runs entirely in your browser.
            Downloaded once, then cached.
          </p>
          <div className="flex items-center gap-4">
            <button
              onClick={generate}
              className="font-mono text-[10px] tracking-widest uppercase border border-foreground px-4 py-1.5 hover:bg-foreground hover:text-background transition-colors"
            >
              Download & Listen
            </button>
            <button
              onClick={() => setStatus("idle")}
              className="font-mono text-[10px] tracking-widest uppercase text-muted-foreground/60 hover:text-muted-foreground transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
