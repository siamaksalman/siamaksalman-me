"use client"

import { useState, useEffect, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Loader2, Globe, Trash2, Languages, Sparkles, MapPin } from "lucide-react"
import { useToast } from "@/hooks/use-toast"
import { SUPPORTED_LANGUAGES, type PostTranslation } from "@/lib/types"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface FaqSuggestion {
  question: string
  answer: string
}

interface SeoAnalysis {
  seoTitle: string
  seoDescription: string
  keywords: string[]
  faqSuggestions: FaqSuggestion[]
  geoRegions: string[]
}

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
  const [translations, setTranslations] = useState<PostTranslation[]>([])
  const [selectedLocale, setSelectedLocale] = useState("")
  const [translating, setTranslating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [analyzingSeo, setAnalyzingSeo] = useState(false)
  const [seoAnalysis, setSeoAnalysis] = useState<SeoAnalysis | null>(null)

  const [translatedTitle, setTranslatedTitle] = useState("")
  const [translatedContent, setTranslatedContent] = useState("")
  const [translatedExcerpt, setTranslatedExcerpt] = useState("")
  const [translatedSlug, setTranslatedSlug] = useState("")
  const [seoTitle, setSeoTitle] = useState("")
  const [seoDescription, setSeoDescription] = useState("")
  const [seoKeywords, setSeoKeywords] = useState("")
  const [faqSuggestions, setFaqSuggestions] = useState<FaqSuggestion[]>([])

  const { toast } = useToast()

  const [reloadKey, setReloadKey] = useState(0)
  const fetchTranslations = useCallback(async () => setReloadKey((key) => key + 1), [])

  useEffect(() => {
    let cancelled = false
    fetch(`/api/posts/${postId}/translations`)
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setTranslations(data)
      })
      .catch((error) => console.error("[v0] Failed to fetch translations:", error))
    return () => {
      cancelled = true
    }
  }, [postId, reloadKey])

  const loadTranslation = (locale: string) => {
    const translation = translations.find((t) => t.locale_code === locale)
    setSeoAnalysis(null)
    if (translation) {
      setTranslatedTitle(translation.title)
      setTranslatedContent(translation.content)
      setTranslatedExcerpt(translation.excerpt || "")
      setTranslatedSlug(translation.slug)
      setSeoTitle(translation.seo_title || "")
      setSeoDescription(translation.seo_description || "")
      setSeoKeywords(translation.seo_keywords?.join(", ") || "")
      setFaqSuggestions(translation.faq_suggestions || [])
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
    setFaqSuggestions([])
  }

  const handleLocaleChange = (locale: string) => {
    setSelectedLocale(locale)
    loadTranslation(locale)
  }

  const translateAll = async () => {
    if (!selectedLocale) return
    setTranslating(true)
    try {
      const languageName = SUPPORTED_LANGUAGES.find((l) => l.locale === selectedLocale)?.name || selectedLocale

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
      setTranslatedSlug(`${slug}-${selectedLocale.toLowerCase().replace("-", "")}`)

      toast({ title: "Success", description: "Content translated successfully!" })
    } catch (error) {
      console.error("[v0] Translation error:", error)
      toast({ title: "Error", description: "Failed to translate content", variant: "destructive" })
    } finally {
      setTranslating(false)
    }
  }

  const generateSEO = async () => {
    if (!selectedLocale || !translatedTitle) return
    setAnalyzingSeo(true)
    try {
      const languageName = SUPPORTED_LANGUAGES.find((l) => l.locale === selectedLocale)?.name || selectedLocale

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

      toast({ title: "Success", description: "SEO metadata generated!" })
    } catch (error) {
      console.error("[v0] SEO generation error:", error)
      toast({ title: "Error", description: "Failed to generate SEO metadata", variant: "destructive" })
    } finally {
      setAnalyzingSeo(false)
    }
  }

  const analyzeSeo = async () => {
    if (!selectedLocale || !translatedTitle || !translatedContent) return
    setAnalyzingSeo(true)
    setSeoAnalysis(null)
    try {
      const res = await fetch("/api/seo-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: translatedTitle,
          content: translatedContent,
          locale: selectedLocale,
        }),
      })
      if (!res.ok) throw new Error("Analysis failed")
      const data: SeoAnalysis = await res.json()
      setSeoAnalysis(data)
      toast({ title: "Analysis complete", description: "Gemini SEO/AEO analysis ready." })
    } catch {
      toast({ title: "Error", description: "SEO analysis failed", variant: "destructive" })
    } finally {
      setAnalyzingSeo(false)
    }
  }

  const applySeoSuggestions = () => {
    if (!seoAnalysis) return
    setSeoTitle(seoAnalysis.seoTitle)
    setSeoDescription(seoAnalysis.seoDescription)
    setSeoKeywords(seoAnalysis.keywords.join(", "))
    setFaqSuggestions(seoAnalysis.faqSuggestions)
    toast({ title: "Applied", description: "SEO suggestions applied to form fields." })
  }

  const saveTranslation = async () => {
    if (!selectedLocale || !translatedTitle || !translatedContent || !translatedSlug) {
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
          locale_code: selectedLocale,
          title: translatedTitle,
          content: translatedContent,
          excerpt: translatedExcerpt,
          slug: translatedSlug,
          seo_title: seoTitle || null,
          seo_description: seoDescription || null,
          seo_keywords: seoKeywords ? seoKeywords.split(",").map((k) => k.trim()) : null,
          faq_suggestions: faqSuggestions.length > 0 ? faqSuggestions : null,
        }),
      })

      if (!res.ok) throw new Error("Failed to save translation")

      await fetchTranslations()
      toast({ title: "Success", description: "Translation saved successfully!" })
    } catch (error) {
      console.error("[v0] Save translation error:", error)
      toast({ title: "Error", description: "Failed to save translation", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  const deleteTranslation = async (locale: string) => {
    if (!confirm(`Delete ${locale} translation?`)) return
    try {
      const res = await fetch(`/api/posts/${postId}/translations/${locale}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Failed to delete translation")

      await fetchTranslations()
      if (selectedLocale === locale) {
        setSelectedLocale("")
        clearForm()
      }
      toast({ title: "Success", description: "Translation deleted successfully!" })
    } catch (error) {
      console.error("[v0] Delete translation error:", error)
      toast({ title: "Error", description: "Failed to delete translation", variant: "destructive" })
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
          <Select value={selectedLocale} onValueChange={handleLocaleChange}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a language..." />
            </SelectTrigger>
            <SelectContent>
              {SUPPORTED_LANGUAGES.filter((l) => l.locale !== "en").map((lang) => (
                <SelectItem key={lang.locale} value={lang.locale}>
                  {lang.name} ({lang.locale}){translations.some((t) => t.locale_code === lang.locale) && " ✓"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedLocale && (
          <>
            <div className="flex gap-2 flex-wrap">
              <Button onClick={translateAll} disabled={translating || saving} variant="default">
                {translating ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Translating...</>
                ) : (
                  <><Languages className="h-4 w-4 mr-2" />Auto-Translate All</>
                )}
              </Button>
              {translations.some((t) => t.locale_code === selectedLocale) && (
                <Button variant="destructive" size="sm" onClick={() => deleteTranslation(selectedLocale)} disabled={translating || saving}>
                  <Trash2 className="h-4 w-4 mr-2" />Delete
                </Button>
              )}
            </div>

            <Tabs defaultValue="content" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="content">Content</TabsTrigger>
                <TabsTrigger value="seo">SEO Metadata</TabsTrigger>
                <TabsTrigger value="analyze">AI Analysis</TabsTrigger>
              </TabsList>

              <TabsContent value="content" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="translated-title">Title</Label>
                  <Input id="translated-title" value={translatedTitle} onChange={(e) => setTranslatedTitle(e.target.value)} placeholder="Translated title..." />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="translated-slug">URL Slug</Label>
                  <Input id="translated-slug" value={translatedSlug} onChange={(e) => setTranslatedSlug(e.target.value)} placeholder="url-slug-for-this-translation" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="translated-excerpt">Excerpt</Label>
                  <Textarea id="translated-excerpt" value={translatedExcerpt} onChange={(e) => setTranslatedExcerpt(e.target.value)} placeholder="Translated excerpt..." rows={3} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="translated-content">Content (Markdown)</Label>
                  <Textarea id="translated-content" value={translatedContent} onChange={(e) => setTranslatedContent(e.target.value)} placeholder="Translated content..." rows={15} className="font-mono" />
                </div>
              </TabsContent>

              <TabsContent value="seo" className="space-y-4 mt-4">
                <Button onClick={generateSEO} disabled={analyzingSeo || saving || !translatedTitle} size="sm">
                  {analyzingSeo ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating...</> : <><Languages className="h-4 w-4 mr-2" />Generate SEO Metadata</>}
                </Button>
                <div className="space-y-2">
                  <Label htmlFor="seo-title">SEO Title (60 chars max)</Label>
                  <Input id="seo-title" value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} placeholder="SEO optimized title..." maxLength={60} />
                  <p className="text-xs text-muted-foreground">{seoTitle.length}/60 characters</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="seo-description">SEO Description (160 chars max)</Label>
                  <Textarea id="seo-description" value={seoDescription} onChange={(e) => setSeoDescription(e.target.value)} placeholder="SEO optimized description..." rows={3} maxLength={160} />
                  <p className="text-xs text-muted-foreground">{seoDescription.length}/160 characters</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="seo-keywords">SEO Keywords (comma separated)</Label>
                  <Input id="seo-keywords" value={seoKeywords} onChange={(e) => setSeoKeywords(e.target.value)} placeholder="keyword1, keyword2, keyword3" />
                </div>
                {faqSuggestions.length > 0 && (
                  <div className="space-y-2">
                    <Label>FAQ Suggestions (saved with translation)</Label>
                    <div className="space-y-2">
                      {faqSuggestions.map((faq, i) => (
                        <div key={i} className="rounded-lg border bg-muted/30 p-3 text-sm">
                          <p className="font-medium">{faq.question}</p>
                          <p className="text-muted-foreground mt-1">{faq.answer}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* Task 10.1–10.5: AI Analysis tab */}
              <TabsContent value="analyze" className="space-y-4 mt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium">Gemini SEO/AEO Analysis</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Analyzes translated content using EEAT, AEO, and technical SEO best practices
                    </p>
                  </div>
                  <Button
                    onClick={analyzeSeo}
                    disabled={analyzingSeo || !translatedTitle || !translatedContent}
                    size="sm"
                    variant="outline"
                  >
                    {analyzingSeo ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Analyzing...</>
                    ) : (
                      <><Sparkles className="h-4 w-4 mr-2" />Analyze SEO</>
                    )}
                  </Button>
                </div>

                {!seoAnalysis && !analyzingSeo && (
                  <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                    Click &quot;Analyze SEO&quot; to get Gemini keyword, FAQ, and geo region suggestions
                  </div>
                )}

                {seoAnalysis && (
                  <div className="space-y-4">
                    <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Suggested SEO Title</p>
                        <p className="text-sm font-medium">{seoAnalysis.seoTitle}</p>
                        <p className="text-xs text-muted-foreground">{seoAnalysis.seoTitle.length}/60 chars</p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Suggested Meta Description</p>
                        <p className="text-sm">{seoAnalysis.seoDescription}</p>
                        <p className="text-xs text-muted-foreground">{seoAnalysis.seoDescription.length}/160 chars</p>
                      </div>
                    </div>

                    {seoAnalysis.keywords.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Keywords</p>
                        <div className="flex flex-wrap gap-1.5">
                          {seoAnalysis.keywords.map((kw) => (
                            <Badge key={kw} variant="secondary" className="text-xs">{kw}</Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    {seoAnalysis.faqSuggestions.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">FAQ Suggestions (for featured snippets)</p>
                        <div className="space-y-2">
                          {seoAnalysis.faqSuggestions.map((faq, i) => (
                            <div key={i} className="rounded-lg border p-3 text-sm">
                              <p className="font-medium">{faq.question}</p>
                              <p className="text-muted-foreground mt-1">{faq.answer}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {seoAnalysis.geoRegions.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
                          <MapPin className="inline h-3 w-3 mr-1" />Relevant Geo Regions
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {seoAnalysis.geoRegions.map((region) => (
                            <Badge key={region} variant="outline" className="text-xs font-mono">{region}</Badge>
                          ))}
                        </div>
                      </div>
                    )}

                    <Button onClick={applySeoSuggestions} size="sm" className="w-full">
                      <Sparkles className="h-4 w-4 mr-2" />
                      Apply Suggestions to SEO Fields
                    </Button>
                  </div>
                )}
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
                <Button key={t.locale_code} variant="outline" size="sm" onClick={() => handleLocaleChange(t.locale_code)}>
                  {SUPPORTED_LANGUAGES.find((l) => l.locale === t.locale_code)?.name || t.locale_code}
                </Button>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
