import { DatabaseSync, type SQLInputValue } from "node:sqlite"
import { join } from "node:path"

let content: DatabaseSync | undefined

// This snapshot contains published content only. It never ships in the static output.
export async function sql(strings: TemplateStringsArray, ...values: SQLInputValue[]) {
  content ??= new DatabaseSync(join(process.cwd(), "content.sqlite"), { readOnly: true })
  const rows = content.prepare(strings.join("?")).all(...values)
  return rows.map((row) => {
    for (const field of ["seo_keywords", "faq_suggestions"]) {
      const value = row[field]
      if (typeof value === "string") row[field] = JSON.parse(value)
    }
    // Preserve the existing untyped row contract for page-specific projections.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { ...row, ...("published" in row ? { published: Boolean(row.published) } : {}) } as any
  })
}
