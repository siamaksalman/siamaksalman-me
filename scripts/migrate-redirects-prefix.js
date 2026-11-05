import { neon } from "@neondatabase/serverless"

// Keep these statements identical to scripts/migrate-redirects-prefix.sql
// (lib/redirects-prefix-migration.db.test.ts checks that).
const ADD_COLUMN = `ALTER TABLE redirects ADD COLUMN IF NOT EXISTS match_prefix BOOLEAN NOT NULL DEFAULT false`
const SEED_LOCALES = `INSERT INTO redirects (source_path, destination, permanent, enabled, match_prefix) VALUES
  ('/es', '/es-ES', true, true, true),
  ('/fr', '/fr-FR', true, true, true),
  ('/de', '/de-DE', true, true, true),
  ('/it', '/it-IT', true, true, true),
  ('/pt', '/pt-BR', true, true, true),
  ('/ar', '/ar-SA', true, true, true),
  ('/zh', '/zh-CN', true, true, true),
  ('/ja', '/ja-JP', true, true, true),
  ('/ko', '/ko-KR', true, true, true)
ON CONFLICT (source_path) DO UPDATE SET match_prefix = true WHERE redirects.match_prefix = false`

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Adding match_prefix to redirects and seeding locale short-code redirects...")
    await sql.query(ADD_COLUMN)
    await sql.query(SEED_LOCALES)
    console.log("Migration complete!")
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
