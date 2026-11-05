const WORDS_PER_MINUTE = 200

/** Estimated reading time in whole minutes from a word count (minimum 1). */
export function readTimeFromWordCount(words: number): number {
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}

/** Estimated reading time in whole minutes at ~200 words per minute (minimum 1). */
export function readTime(content: string): number {
  return readTimeFromWordCount(content.trim().split(/\s+/).length)
}
