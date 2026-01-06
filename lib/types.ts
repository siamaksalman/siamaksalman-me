export interface Post {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  published: boolean
  created_at: string
  updated_at: string
}

export interface CreatePostInput {
  title: string
  content: string
  excerpt?: string
  published?: boolean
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
  language_code: string
  title: string
  content: string
  excerpt: string
  slug: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
  created_at: string
  updated_at: string
}

export interface CreateTranslationInput {
  post_id: string
  language_code: string
  title: string
  content: string
  excerpt?: string
  slug: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
}

export interface UpdateTranslationInput {
  title?: string
  content?: string
  excerpt?: string
  slug?: string
  seo_title?: string
  seo_description?: string
  seo_keywords?: string[]
}

export const SUPPORTED_LANGUAGES = [
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "ar", name: "Arabic" },
  { code: "zh", name: "Chinese" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
] as const
