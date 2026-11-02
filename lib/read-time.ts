/** Estimated reading time in whole minutes at ~200 words per minute (minimum 1). */
export function readTime(content: string): number {
  return Math.max(1, Math.ceil(content.trim().split(/\s+/).length / 200))
}
