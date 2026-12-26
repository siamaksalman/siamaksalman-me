import { gitPosts } from "./git-posts"

export function withGitPosts<T extends { slug: string; created_at: string }>(rows: T[]) {
  const articles = gitPosts.filter(post => post.published).map(post => ({
    ...post,
    seo_description: post.seo_description ?? null,
  }))
  const slugs = new Set(articles.map(post => post.slug))
  return [...articles, ...rows.filter(row => !slugs.has(row.slug))]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
}
