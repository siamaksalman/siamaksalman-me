import { neon } from "@neondatabase/serverless"

let client: ReturnType<typeof neon> | null = null

function getSqlClient() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not defined")
  }

  client ??= neon(process.env.DATABASE_URL)
  return client
}

// Row shapes are untyped across the app, so the tagged template stays loosely typed.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const sql: any = (strings: TemplateStringsArray, ...values: unknown[]) => {
  return getSqlClient()(strings, ...values)
}
