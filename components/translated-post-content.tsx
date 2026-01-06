"use client"

import { useState, useEffect } from "react"
import ReactMarkdown from "react-markdown"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Languages } from "lucide-react"

interface TranslatedPostContentProps {
  post: {
    id: number
    title: string
    content: string
    excerpt: string
    created_at: string
    updated_at: string | null
  }
}

export function TranslatedPostContent({ post }: TranslatedPostContentProps) {
  const [currentLang, setCurrentLang] = useState("en")
  const [translation, setTranslation] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const saved = localStorage.getItem("preferredLanguage")
    if (saved) {
      setCurrentLang(saved)
    }

    const handleLanguageChange = (e: CustomEvent) => {
      setCurrentLang(e.detail)
    }

    window.addEventListener("languageChange", handleLanguageChange as EventListener)
    return () => window.removeEventListener("languageChange", handleLanguageChange as EventListener)
  }, [])

  useEffect(() => {
    if (currentLang === "en") {
      setTranslation(null)
      return
    }

    const fetchTranslation = async () => {
      setLoading(true)
      try {
        const res = await fetch(`/api/posts/${post.id}/translations/${currentLang}`)

        if (!res.ok) {
          if (res.status === 404) {
            console.log("[v0] Translation not found for", currentLang)
          } else {
            console.error("[v0] Error response:", res.status, res.statusText)
          }
          setTranslation(null)
          return
        }

        const contentType = res.headers.get("content-type")
        if (!contentType || !contentType.includes("application/json")) {
          console.error("[v0] Invalid response type:", contentType)
          setTranslation(null)
          return
        }

        const data = await res.json()
        setTranslation(data)
      } catch (error) {
        console.error("[v0] Error fetching translation:", error)
        setTranslation(null)
      } finally {
        setLoading(false)
      }
    }

    fetchTranslation()
  }, [currentLang, post.id])

  const displayTitle = translation?.title || post.title
  const displayContent = translation?.content || post.content
  const displayDate = translation?.created_at || post.created_at

  return (
    <article>
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-4">
            <CardTitle className="text-4xl text-balance">{displayTitle}</CardTitle>
            {currentLang !== "en" && !loading && !translation && (
              <Badge variant="secondary" className="shrink-0">
                Original
              </Badge>
            )}
            {currentLang !== "en" && translation && (
              <Badge variant="default" className="shrink-0 gap-1">
                <Languages className="h-3 w-3" />
                Translated
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground mt-4">Published on {new Date(displayDate).toLocaleDateString()}</p>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-muted-foreground">Loading translation...</div>
          ) : (
            <>
              {currentLang !== "en" && !translation && (
                <Alert className="mb-6">
                  <Languages className="h-4 w-4" />
                  <AlertDescription>
                    Translation not available for this language. Showing original content.
                  </AlertDescription>
                </Alert>
              )}
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <ReactMarkdown>{displayContent}</ReactMarkdown>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </article>
  )
}
