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
    console.log("Reading SQL setup file...")
    const sqlPath = path.join(__dirname, "setup-db.sql")
    const sqlContent = fs.readFileSync(sqlPath, "utf8")

    console.log("Executing SQL commands...")
    // Split commands by semicolon to execute them one by one if needed,
    // but neon() can often handle blocks. For safety with extensions/functions,
    // we'll try executing the whole block.
    await sql(sqlContent)

    console.log("Database initialized successfully!")
  } catch (error) {
    console.error("Error initializing database:", error)
    process.exit(1)
  }
}

main()
