import type { McpServer } from "@modelcontextprotocol/server"
import { z } from "zod"

import { sql } from "@/lib/db"
import { registerProjectTools } from "@/lib/mcp/project-tools"
import { normalizeLocale, supportedLocaleList, translationSlug } from "@/lib/mcp/locales"
import { insertPost, slugifyPostTitle } from "@/lib/posts"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

export type ToolResult = { content: { type: "text"; text: string }[]; isError?: boolean }

export const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] })
export const fail = (message: string): ToolResult => ({ content: [{ type: "text", text: message }], isError: true })

const DEFAULT_LIST_LIMIT = 50

const seoTitleField = z.string().trim().min(1).max(60).describe("SEO title, under 60 characters, primary keyword near the start")
const seoDescriptionField = z
  .string()
  .trim()
  .min(1)
  .max(160)
  .describe("Meta description, under 160 characters, with a clear call to action")
const seoKeywordsField = z
  .array(z.string().trim().min(1))
  .min(3)
  .max(10)
  .describe("3-10 specific keywords, including long-tail variants (not single generic words)")
const faqField = z
  .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1) }))
  .max(8)
  .describe("FAQ pairs phrased the way people search, each with a direct concise answer (used for FAQ rich results)")

export const createPostShape = {
  title: z.string().trim().min(1).describe("Post title"),
  content: z.string().min(1).describe("Post body in Markdown"),
  excerpt: z.string().optional().describe("Short summary shown in listings"),
  slug: z.string().optional().describe("URL slug; generated from the title if omitted"),
  published: z.boolean().default(false).describe("Publish immediately. Defaults to false (draft)."),
  seo_title: seoTitleField,
  seo_description: seoDescriptionField,
  seo_keywords: seoKeywordsField,
  faq_suggestions: faqField.optional(),
}

export const addTranslationShape = {
  post_id: z.string().uuid().describe("ID of the post being translated (from create_post or list_posts)"),
  locale_code: z.string().min(1).describe("Target language, e.g. 'es' or 'es-ES'. See list_languages."),
  title: z.string().trim().min(1).describe("Translated title"),
  content: z.string().min(1).describe("Translated body in Markdown"),
  excerpt: z.string().optional(),
  slug: z.string().optional().describe("Translated slug; derived from the title if omitted"),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  seo_keywords: z.array(z.string()).optional(),
  faq_suggestions: z.array(z.object({ question: z.string(), answer: z.string() })).optional(),
}

export const updatePostShape = {
  id: z.string().uuid().describe("Post ID"),
  title: z.string().trim().min(1).optional(),
  content: z.string().min(1).optional(),
  excerpt: z.string().optional(),
  published: z.boolean().optional().describe("Set true to publish a draft"),
  slug: z.string().trim().min(1).optional().describe("New URL slug (normalized; must be unused). Changing it breaks the old URL."),
  seo_title: seoTitleField.optional(),
  seo_description: seoDescriptionField.optional(),
  seo_keywords: seoKeywordsField.optional(),
  faq_suggestions: faqField.optional(),
}

export const getPostShape = {
  id: z.string().uuid().describe("Post ID (from create_post or list_posts)"),
}

export const listPostsShape = {
  published: z.boolean().optional().describe("Filter by published state; omit for all posts"),
  limit: z.number().int().min(1).max(100).optional().describe(`Max posts to return (default ${DEFAULT_LIST_LIMIT})`),
}

export async function createPost(args: z.infer<z.ZodObject<typeof createPostShape>>) {
  const post = await insertPost({
    title: args.title,
    content: args.content,
    excerpt: args.excerpt,
    slug: args.slug,
    published: args.published,
    seo_title: args.seo_title,
    seo_description: args.seo_description,
    seo_keywords: args.seo_keywords,
    faq_suggestions: args.faq_suggestions,
  })
  return ok({ id: post.id, slug: post.slug, published: post.published })
}

export async function addTranslation(args: z.infer<z.ZodObject<typeof addTranslationShape>>) {
  if (args.locale_code.trim().toLowerCase() === "en") {
    return fail("en is the original language of every post and cannot be a translation. Use update_post to edit the post itself.")
  }

  const locale = normalizeLocale(args.locale_code)
  if (!locale) {
    return fail(`Unsupported locale_code "${args.locale_code}". Supported: ${supportedLocaleList()}`)
  }

  const [post] = await sql`SELECT id, slug FROM posts WHERE id = ${args.post_id}`
  if (!post) {
    return fail(`Post not found: ${args.post_id}`)
  }

  const slug = translationSlug({ slug: args.slug, title: args.title, baseSlug: post.slug, locale })
  const faq = args.faq_suggestions ? JSON.stringify(args.faq_suggestions) : null

  const [translation] = await sql`
    INSERT INTO post_translations
      (post_id, locale_code, title, content, excerpt, slug, seo_title, seo_description, seo_keywords, faq_suggestions)
    VALUES
      (${args.post_id}, ${locale}, ${args.title}, ${args.content}, ${args.excerpt || ""}, ${slug}, ${args.seo_title || null}, ${args.seo_description || null}, ${args.seo_keywords || null}, ${faq})
    ON CONFLICT (post_id, locale_code)
    DO UPDATE SET
      title = ${args.title},
      content = ${args.content},
      excerpt = ${args.excerpt || ""},
      slug = ${slug},
      seo_title = ${args.seo_title || null},
      seo_description = ${args.seo_description || null},
      seo_keywords = ${args.seo_keywords || null},
      faq_suggestions = ${faq},
      updated_at = NOW()
    RETURNING id, post_id, locale_code, slug, updated_at
  `
  return ok(translation)
}

export async function updatePost(args: z.infer<z.ZodObject<typeof updatePostShape>>) {
  const { id, title, content, excerpt, published } = args
  const { seo_title, seo_description, seo_keywords, faq_suggestions } = args
  if ([title, content, excerpt, published, args.slug, seo_title, seo_description, seo_keywords, faq_suggestions].every((value) => value === undefined)) {
    return fail("Provide at least one of: title, content, excerpt, published, slug, seo_title, seo_description, seo_keywords, faq_suggestions")
  }

  let slug: string | null = null
  if (args.slug !== undefined) {
    slug = slugifyPostTitle(args.slug, "")
    if (!slug) {
      return fail("slug must contain letters or numbers")
    }
    const taken = await sql`SELECT 1 FROM posts WHERE slug = ${slug} AND id <> ${id} LIMIT 1`
    if (taken.length > 0) {
      return fail(`Slug already in use by another post: ${slug}`)
    }
  }

  const faq = faq_suggestions ? JSON.stringify(faq_suggestions) : null

  // COALESCE keeps untouched fields (the REST PATCH route overwrites everything).
  const [post] = await sql`
    UPDATE posts
    SET title = COALESCE(${title ?? null}, title),
        content = COALESCE(${content ?? null}, content),
        excerpt = COALESCE(${excerpt ?? null}, excerpt),
        published = COALESCE(${published ?? null}, published),
        slug = COALESCE(${slug}, slug),
        seo_title = COALESCE(${seo_title ?? null}, seo_title),
        seo_description = COALESCE(${seo_description ?? null}, seo_description),
        seo_keywords = COALESCE(${seo_keywords ?? null}, seo_keywords),
        faq_suggestions = COALESCE(${faq}::jsonb, faq_suggestions),
        updated_at = NOW()
    WHERE id = ${id}
    RETURNING id, slug, title, published
  `
  if (!post) {
    return fail(`Post not found: ${id}`)
  }
  return ok(post)
}

export async function getPost(args: z.infer<z.ZodObject<typeof getPostShape>>) {
  const [post] = await sql`
    SELECT id, title, slug, content, excerpt, published, seo_title, seo_description, seo_keywords, faq_suggestions, created_at, updated_at
    FROM posts
    WHERE id = ${args.id}
  `
  if (!post) {
    return fail(`Post not found: ${args.id}`)
  }

  const translations = await sql`
    SELECT locale_code, title, slug, content, excerpt, seo_title, seo_description, seo_keywords, faq_suggestions, updated_at
    FROM post_translations
    WHERE post_id = ${args.id}
    ORDER BY locale_code
  `
  return ok({ ...post, translations })
}

export async function listPosts(args: z.infer<z.ZodObject<typeof listPostsShape>>) {
  const published = args.published ?? null
  const limit = args.limit ?? DEFAULT_LIST_LIMIT

  const posts = await sql`
    SELECT p.id, p.title, p.slug, p.published, p.created_at,
           ARRAY(SELECT pt.locale_code FROM post_translations pt WHERE pt.post_id = p.id ORDER BY pt.locale_code) AS locales
    FROM posts p
    WHERE (${published}::boolean IS NULL OR p.published = ${published}::boolean)
    ORDER BY p.created_at DESC
    LIMIT ${limit}
  `
  return ok(posts)
}

export async function listLanguages() {
  return ok(
    SUPPORTED_LANGUAGES.filter((lang) => lang.locale !== "en").map(({ code, locale, name }) => ({ code, locale, name })),
  )
}

export function safe<A>(name: string, handler: (args: A) => Promise<ToolResult>) {
  return async (args: A): Promise<ToolResult> => {
    try {
      return await handler(args)
    } catch (error) {
      console.error(`[v0] MCP tool ${name} failed:`, error)
      return fail(`${name} failed due to a server error`)
    }
  }
}

export function registerTools(server: McpServer) {
  server.registerTool(
    "create_post",
    {
      description:
        "Create a blog post. Defaults to a draft; set published=true to publish immediately. SEO fields are required: write seo_title (<60 chars), seo_description (<160 chars) and 3-10 seo_keywords from the post content, and add faq_suggestions when the post answers common questions. Ask the user only if the topic is too ambiguous to infer them.",
      inputSchema: z.object(createPostShape),
    },
    safe("create_post", createPost),
  )
  server.registerTool(
    "add_translation",
    {
      description: "Add or replace a translation of a post. You supply the translated text; the server only stores it.",
      inputSchema: z.object(addTranslationShape),
    },
    safe("add_translation", addTranslation),
  )
  server.registerTool(
    "update_post",
    {
      description:
        "Update fields of an existing post (only the fields you pass change), including its slug. Use published=true to publish a draft. SEO fields (seo_title, seo_description, seo_keywords, faq_suggestions) can be updated too. Call get_post first to see the current content.",
      inputSchema: z.object(updatePostShape),
    },
    safe("update_post", updatePost),
  )
  server.registerTool(
    "get_post",
    {
      description: "Get one post in full (content, slug, status) with all of its translations. Use before editing.",
      inputSchema: z.object(getPostShape),
    },
    safe("get_post", getPost),
  )
  server.registerTool(
    "list_posts",
    {
      description: "List posts with the locales that already have translations.",
      inputSchema: z.object(listPostsShape),
    },
    safe("list_posts", listPosts),
  )
  server.registerTool(
    "list_languages",
    {
      description: "List supported translation languages (code and stored locale). English is the base language, not a translation target.",
    },
    safe("list_languages", async () => listLanguages()),
  )
  registerProjectTools(server)
}
