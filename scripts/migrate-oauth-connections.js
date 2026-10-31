import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Running oauth-connections migration...")
    await sql.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`)
    await sql.query(`CREATE TABLE IF NOT EXISTS oauth_connections (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      name TEXT NOT NULL,
      redirect_host TEXT NOT NULL,
      code_jti TEXT UNIQUE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      last_used_at TIMESTAMP WITH TIME ZONE,
      revoked_at TIMESTAMP WITH TIME ZONE
    )`)
    // For databases that ran an earlier version of this migration.
    await sql.query(`ALTER TABLE oauth_connections ADD COLUMN IF NOT EXISTS code_jti TEXT UNIQUE`)
    console.log("Migration complete. Verifying schema...")

    const cols = await sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'oauth_connections'
      ORDER BY ordinal_position
    `
    console.table(cols)
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
