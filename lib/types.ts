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
