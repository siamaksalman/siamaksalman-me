import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    const before = await sql`SELECT COUNT(*) as count FROM post_translations`
    console.log(`Rows before migration: ${before[0].count}`)

    console.log("Running SEO/GEO migration...")
    await sql.query("ALTER TABLE post_translations RENAME COLUMN language_code TO locale_code")
    await sql.query("ALTER TABLE post_translations ALTER COLUMN locale_code TYPE VARCHAR(10)")
    await sql.query(`UPDATE post_translations SET locale_code = CASE locale_code
      WHEN 'es' THEN 'es-ES' WHEN 'fr' THEN 'fr-FR' WHEN 'de' THEN 'de-DE'
      WHEN 'it' THEN 'it-IT' WHEN 'pt' THEN 'pt-BR' WHEN 'ar' THEN 'ar-SA'
      WHEN 'zh' THEN 'zh-CN' WHEN 'ja' THEN 'ja-JP' WHEN 'ko' THEN 'ko-KR'
      ELSE locale_code END`)
    await sql.query("ALTER TABLE post_translations ADD COLUMN IF NOT EXISTS faq_suggestions JSONB")

    const after = await sql`SELECT COUNT(*) as count FROM post_translations`
    console.log(`Rows after migration: ${after[0].count}`)

    const cols = await sql`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'post_translations'
      ORDER BY ordinal_position
    `
    console.table(cols)
    console.log("Migration complete!")
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
