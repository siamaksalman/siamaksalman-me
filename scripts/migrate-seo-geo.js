import { neon } from "@neondatabase/serverless"
import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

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
    const sqlPath = path.join(__dirname, "migrate-seo-geo.sql")
    const sqlContent = fs.readFileSync(sqlPath, "utf8")
    await sql(sqlContent)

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
