import { neon } from "@neondatabase/serverless"

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("Error: DATABASE_URL environment variable is not set.")
    process.exit(1)
  }

  const sql = neon(process.env.DATABASE_URL)

  try {
    console.log("Creating newsletter_subscribers table...")
    await sql.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`)
    await sql.query(`CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
      email TEXT NOT NULL UNIQUE,
      subscribed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      unsubscribed_at TIMESTAMPTZ
    )`)
    await sql.query(`CREATE TABLE IF NOT EXISTS rate_limits (
      key TEXT NOT NULL,
      window_start TIMESTAMPTZ NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (key, window_start)
    )`)
    console.log("Migration complete!")
  } catch (error) {
    console.error("Migration failed:", error)
    process.exit(1)
  }
}

main()
