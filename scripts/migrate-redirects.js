import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Creating redirects table...")
    await sql.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`)
    await sql.query(`CREATE TABLE IF NOT EXISTS redirects (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      source_path TEXT NOT NULL UNIQUE,
      destination TEXT NOT NULL,
      permanent BOOLEAN NOT NULL DEFAULT true,
      enabled BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )`)
    await sql.query(`CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = CURRENT_TIMESTAMP;
        RETURN NEW;
      END;
      $$ language 'plpgsql'`)
    await sql.query(`DROP TRIGGER IF EXISTS update_redirects_updated_at ON redirects`)
    await sql.query(`CREATE TRIGGER update_redirects_updated_at
      BEFORE UPDATE ON redirects
      FOR EACH ROW
      EXECUTE FUNCTION update_updated_at_column()`)
    console.log("Migration complete!")
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
