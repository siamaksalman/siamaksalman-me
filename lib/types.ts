export interface Post {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  published: boolean
  seo_title?: string | null
  seo_description?: string | null
  seo_keywords?: string[] | null
  faq_suggestions?: Array<{ question: string; answer: string }> | null
  created_at: string
  updated_at: string
}

export interface CreatePostInput {
  title: string
  content: string
  excerpt?: string
  published?: boolean
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  faq_suggestions?: Array<{ question: string; answer: string }>
}

export interface UpdatePostInput {
  title?: string
  content?: string
  excerpt?: string
  published?: boolean
}

export interface PostTranslation {
  id: string
  post_id: string
  locale_code: string
  title: string
  content: string
  excerpt: string
  slug: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  faq_suggestions?: Array<{ question: string; answer: string }>
  created_at: string
  updated_at: string
}

export interface CreateTranslationInput {
  post_id: string
  locale_code: string
  title: string
  content: string
  excerpt?: string
  slug: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  faq_suggestions?: Array<{ question: string; answer: string }>
}

export interface UpdateTranslationInput {
  title?: string
  content?: string
  excerpt?: string
  slug?: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  faq_suggestions?: Array<{ question: string; answer: string }>
}

export interface Project {
  id: string
  name: string
  slug: string
  tagline: string
  description: string
  url: string
  image_url: string | null
  repo_url: string | null
  sort_order: number
  published: boolean
  seo_title: string | null
  seo_description: string | null
  seo_keywords: string[] | null
  created_at: string
  updated_at: string
}

export const SUPPORTED_LANGUAGES = [
  { code: "en", locale: "en",    name: "English",   flag: "🇬🇧" },
  { code: "es", locale: "es-ES", name: "Español",   flag: "🇪🇸" },
  { code: "fr", locale: "fr-FR", name: "Français",  flag: "🇫🇷" },
  { code: "de", locale: "de-DE", name: "Deutsch",   flag: "🇩🇪" },
  { code: "it", locale: "it-IT", name: "Italiano",  flag: "🇮🇹" },
  { code: "pt", locale: "pt-BR", name: "Português", flag: "🇧🇷" },
  { code: "ar", locale: "ar-SA", name: "العربية",   flag: "🇸🇦" },
  { code: "zh", locale: "zh-CN", name: "中文",      flag: "🇨🇳" },
  { code: "ja", locale: "ja-JP", name: "日本語",    flag: "🇯🇵" },
  { code: "ko", locale: "ko-KR", name: "한국어",    flag: "🇰🇷" },
] as const

export type LocaleCode = (typeof SUPPORTED_LANGUAGES)[number]["locale"]
export type LangCode = (typeof SUPPORTED_LANGUAGES)[number]["code"]
