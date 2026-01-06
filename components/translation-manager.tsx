"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Loader2, Globe, Trash2, Languages } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { SUPPORTED_LANGUAGES } from "@/lib/types"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface TranslationManagerProps {
  postId: string
  originalTitle: string
  originalContent: string
  originalExcerpt: string
}

export function TranslationManager({
  postId,
  originalTitle,
  originalContent,
  originalExcerpt,
}: TranslationManagerProps) {
  const [translations, setTranslations] = useState<any[]>([])
  const [selectedLanguage, setSelectedLanguage] = useState("")
  const [translating, setTranslating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)

  const [translatedTitle, setTranslatedTitle] = useState("")
  const [translatedContent, setTranslatedContent] = useState("")
  const [translatedExcerpt, setTranslatedExcerpt] = useState("")
  const [translatedSlug, setTranslatedSlug] = useState("")
  const [seoTitle, setSeoTitle] = useState("")
  const [seoDescription, setSeoDescription] = useState("")
  const [seoKeywords, setSeoKeywords] = useState("")

  const { toast } = useToast()

  useEffect(() => {
    fetchTranslations()
  }, [postId])

  const fetchTranslations = async () => {
    try {
      const res = await fetch(`/api/posts/${postId}/translations`)
      const data = await res.json()
      setTranslations(data)
    } catch (error) {
      console.error("[v0] Failed to fetch translations:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadTranslation = (lang: string) => {
    const translation = translations.find((t) => t.language_code === lang)
    if (translation) {
      setTranslatedTitle(translation.title)
      setTranslatedContent(translation.content)
      setTranslatedExcerpt(translation.excerpt || "")
      setTranslatedSlug(translation.slug)
      setSeoTitle(translation.seo_title || "")
      setSeoDescription(translation.seo_description || "")
      setSeoKeywords(translation.seo_keywords?.join(", ") || "")
    } else {
      clearForm()
    }
  }

  const clearForm = () => {
    setTranslatedTitle("")
    setTranslatedContent("")
    setTranslatedExcerpt("")
    setTranslatedSlug("")
    setSeoTitle("")
    setSeoDescription("")
    setSeoKeywords("")
  }

  const handleLanguageChange = (lang: string) => {
    setSelectedLanguage(lang)
    loadTranslation(lang)
  }

  const translateAll = async () => {
    if (!selectedLanguage) return

    setTranslating(true)
    try {
      const languageName = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage)?.name || selectedLanguage

      const [titleRes, contentRes, excerptRes] = await Promise.all([
        fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: originalTitle, targetLanguage: languageName, type: "title" }),
        }),
        fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: originalContent, targetLanguage: languageName, type: "content" }),
        }),
        originalExcerpt
          ? fetch("/api/translate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: originalExcerpt, targetLanguage: languageName, type: "excerpt" }),
            })
          : Promise.resolve(null),
      ])

      const titleData = await titleRes.json()
      const contentData = await contentRes.json()
      const excerptData = excerptRes ? await excerptRes.json() : null

      setTranslatedTitle(titleData.text)
      setTranslatedContent(contentData.text)
      if (excerptData) setTranslatedExcerpt(excerptData.text)

      const slug = titleData.text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
      setTranslatedSlug(`${slug}-${selectedLanguage}`)

      toast({
        title: "Success",
        description: "Content translated successfully!",
      })
    } catch (error) {
      console.error("[v0] Translation error:", error)
      toast({
        title: "Error",
        description: "Failed to translate content",
        variant: "destructive",
      })
    } finally {
      setTranslating(false)
    }
  }

  const generateSEO = async () => {
    if (!selectedLanguage || !translatedTitle) return

    setTranslating(true)
    try {
      const languageName = SUPPORTED_LANGUAGES.find((l) => l.code === selectedLanguage)?.name || selectedLanguage

      const [seoTitleRes, seoDescRes] = await Promise.all([
        fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: translatedTitle, targetLanguage: languageName, type: "seo_title" }),
        }),
        fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: translatedExcerpt || translatedContent.substring(0, 200),
            targetLanguage: languageName,
            type: "seo_description",
          }),
        }),
      ])

      const seoTitleData = await seoTitleRes.json()
      const seoDescData = await seoDescRes.json()

      setSeoTitle(seoTitleData.text)
      setSeoDescription(seoDescData.text)

      toast({
        title: "Success",
        description: "SEO metadata generated successfully!",
      })
    } catch (error) {
      console.error("[v0] SEO generation error:", error)
      toast({
        title: "Error",
        description: "Failed to generate SEO metadata",
        variant: "destructive",
      })
    } finally {
      setTranslating(false)
    }
  }

  const saveTranslation = async () => {
    if (!selectedLanguage || !translatedTitle || !translatedContent || !translatedSlug) {
      toast({
        title: "Error",
        description: "Language, title, content, and slug are required",
        variant: "destructive",
      })
      return
    }

    setSaving(true)
    try {
      const res = await fetch(`/api/posts/${postId}/translations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language_code: selectedLanguage,
          title: translatedTitle,
          content: translatedContent,
          excerpt: translatedExcerpt,
          slug: translatedSlug,
          seo_title: seoTitle || null,
          seo_description: seoDescription || null,
          seo_keywords: seoKeywords ? seoKeywords.split(",").map((k) => k.trim()) : null,
        }),
      })

      if (!res.ok) throw new Error("Failed to save translation")

      await fetchTranslations()
      toast({
        title: "Success",
        description: "Translation saved successfully!",
      })
    } catch (error) {
      console.error("[v0] Save translation error:", error)
      toast({
        title: "Error",
        description: "Failed to save translation",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const deleteTranslation = async (lang: string) => {
    if (!confirm(`Delete ${lang} translation?`)) return

    try {
      const res = await fetch(`/api/posts/${postId}/translations/${lang}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete translation")

      await fetchTranslations()
      if (selectedLanguage === lang) {
        setSelectedLanguage("")
        clearForm()
      }

      toast({
        title: "Success",
        description: "Translation deleted successfully!",
      })
    } catch (error) {
      console.error("[v0] Delete translation error:", error)
      toast({
        title: "Error",
        description: "Failed to delete translation",
        variant: "destructive",
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Globe className="h-5 w-5" />
          Translation Manager
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Select Language</Label>
          <Select value={selectedLanguage} onValueChange={handleLanguageChange}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a language..." />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_LANGUAGES.map((lang) => (
                <SelectItem key={lang.code} value={lang.code}>
                  {lang.name} ({lang.code}){translations.some((t) => t.language_code === lang.code) && " ✓"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedLanguage && (
          <>
            <div className="flex gap-2">
              <Button onClick={translateAll} disabled={translating || saving} variant="default">
                {translating ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Translating...
                  </>
                ) : (
                  <>
                    <Languages className="h-4 w-4 mr-2" />
                    Auto-Translate All
                  </>
                )}
              </Button>
              {translations.some((t) => t.language_code === selectedLanguage) && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deleteTranslation(selectedLanguage)}
                  disabled={translating || saving}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
              )}
            </div>

            <Tabs defaultValue="content" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="content">Content</TabsTrigger>
                <TabsTrigger value="seo">SEO Metadata</TabsTrigger>
              </TabsList>

              <TabsContent value="content" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="translated-title">Title</Label>
                  <Input
                    id="translated-title"
                    value={translatedTitle}
                    onChange={(e) => setTranslatedTitle(e.target.value)}
                    placeholder="Translated title..."
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="translated-slug">URL Slug</Label>
                  <Input
                    id="translated-slug"
                    value={translatedSlug}
                    onChange={(e) => setTranslatedSlug(e.target.value)}
                    placeholder="url-slug-for-this-translation"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="translated-excerpt">Excerpt</Label>
                  <Textarea
                    id="translated-excerpt"
                    value={translatedExcerpt}
                    onChange={(e) => setTranslatedExcerpt(e.target.value)}
                    placeholder="Translated excerpt..."
                    rows={3}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="translated-content">Content (Markdown)</Label>
                  <Textarea
                    id="translated-content"
                    value={translatedContent}
                    onChange={(e) => setTranslatedContent(e.target.value)}
                    placeholder="Translated content..."
                    rows={15}
                    className="font-mono"
                  />
                </div>
              </TabsContent>

              <TabsContent value="seo" className="space-y-4 mt-4">
                <Button onClick={generateSEO} disabled={translating || saving || !translatedTitle} size="sm">
                  {translating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Languages className="h-4 w-4 mr-2" />
                      Generate SEO Metadata
                    </>
                  )}
                </Button>

                <div className="space-y-2">
                  <Label htmlFor="seo-title">SEO Title (60 chars max)</Label>
                  <Input
                    id="seo-title"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder="SEO optimized title..."
                    maxLength={60}
                  />
                  <p className="text-xs text-muted-foreground">{seoTitle.length}/60 characters</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="seo-description">SEO Description (160 chars max)</Label>
                  <Textarea
                    id="seo-description"
                    value={seoDescription}
                    onChange={(e) => setSeoDescription(e.target.value)}
                    placeholder="SEO optimized description..."
                    rows={3}
                    maxLength={160}
                  />
                  <p className="text-xs text-muted-foreground">{seoDescription.length}/160 characters</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="seo-keywords">SEO Keywords (comma separated)</Label>
                  <Input
                    id="seo-keywords"
                    value={seoKeywords}
                    onChange={(e) => setSeoKeywords(e.target.value)}
                    placeholder="keyword1, keyword2, keyword3"
                  />
                </div>
              </TabsContent>
            </Tabs>

            <Button onClick={saveTranslation} disabled={saving || translating}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Translation
            </Button>
          </>
        )}

        {translations.length > 0 && (
          <div className="space-y-2">
            <Label>Existing Translations</Label>
            <div className="flex flex-wrap gap-2">
              {translations.map((t) => (
                <Button
                  key={t.language_code}
                  variant="outline"
                  size="sm"
                  onClick={() => handleLanguageChange(t.language_code)}
                >
                  {SUPPORTED_LANGUAGES.find((l) => l.code === t.language_code)?.name || t.language_code}
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
