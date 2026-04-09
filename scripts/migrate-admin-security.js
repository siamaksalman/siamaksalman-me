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
    console.log("Running admin-security migration...")
    const sqlPath = path.join(__dirname, "migrate-admin-security.sql")
    const sqlContent = fs.readFileSync(sqlPath, "utf8")
    await sql(sqlContent)
    console.log("Migration complete. Verifying schema...")

    const cols = await sql`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_name = 'admin_users'
      ORDER BY ordinal_position
    `
    console.table(cols)
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
