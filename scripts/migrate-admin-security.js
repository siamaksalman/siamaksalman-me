import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Running admin-security migration...")
    await sql.query(`ALTER TABLE admin_users
      ADD COLUMN IF NOT EXISTS setup_locked BOOLEAN NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS recovery_question TEXT,
      ADD COLUMN IF NOT EXISTS recovery_answer_hash TEXT`)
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
