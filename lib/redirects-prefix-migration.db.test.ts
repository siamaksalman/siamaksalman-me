// Applies scripts/migrate-redirects-prefix.sql to a real in-process Postgres (PGlite), twice.
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { PGlite } from "@electric-sql/pglite"
import { beforeAll, describe, expect, it } from "vitest"

const sqlText = readFileSync(join(process.cwd(), "scripts/migrate-redirects-prefix.sql"), "utf8")
const jsText = readFileSync(join(process.cwd(), "scripts/migrate-redirects-prefix.js"), "utf8")
const db = new PGlite()

const LOCALES: Record<string, string> = {
  "/es": "/es-ES", "/fr": "/fr-FR", "/de": "/de-DE", "/it": "/it-IT", "/pt": "/pt-BR",
  "/ar": "/ar-SA", "/zh": "/zh-CN", "/ja": "/ja-JP", "/ko": "/ko-KR",
}

const dump = async () =>
  (await db.query(`SELECT source_path, destination, permanent, enabled, match_prefix FROM redirects ORDER BY source_path`)).rows

describe("migrate-redirects-prefix", () => {
  let afterFirst: unknown[]
  let stamps: unknown[]
  beforeAll(async () => {
    // Pre-migration shape (PGlite lacks uuid-ossp, so gen_random_uuid()).
    await db.exec(`CREATE TABLE redirects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      source_path TEXT NOT NULL UNIQUE,
      destination TEXT NOT NULL,
      permanent BOOLEAN NOT NULL DEFAULT true,
      enabled BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    )`)
    await db.exec(`CREATE FUNCTION touch_updated_at() RETURNS TRIGGER AS $$
      BEGIN NEW.updated_at = clock_timestamp(); RETURN NEW; END; $$ language 'plpgsql';
      CREATE TRIGGER t BEFORE UPDATE ON redirects FOR EACH ROW EXECUTE FUNCTION touch_updated_at()`)
    await db.exec(`INSERT INTO redirects (source_path, destination, permanent, enabled) VALUES
      ('/zh', '/custom-zh', false, false),
      ('/es', '/es-ES', true, true),
      ('/old', '/new', true, true)`)
    await db.exec(sqlText)
    afterFirst = await dump()
    stamps = (await db.query(`SELECT source_path, updated_at FROM redirects ORDER BY source_path`)).rows
    await db.exec(sqlText)
  })

  it("adds the column", async () => {
    const r = await db.query(`SELECT data_type, is_nullable, column_default FROM information_schema.columns WHERE table_name='redirects' AND column_name='match_prefix'`)
    expect(r.rows).toEqual([{ data_type: "boolean", is_nullable: "NO", column_default: "false" }])
  })

  it("has the nine locale rows as prefix rows", async () => {
    const rows = (await dump()) as { source_path: string; destination: string; match_prefix: boolean }[]
    const prefix = rows.filter((r) => r.match_prefix)
    expect(prefix.map((r) => r.source_path).sort()).toEqual(Object.keys(LOCALES).sort())
    for (const r of prefix) if (r.source_path !== "/zh") expect(r.destination).toBe(LOCALES[r.source_path])
  })

  it("keeps admin edits to an existing row while gaining match_prefix", async () => {
    const r = await db.query(`SELECT destination, permanent, enabled, match_prefix FROM redirects WHERE source_path='/zh'`)
    expect(r.rows).toEqual([{ destination: "/custom-zh", permanent: false, enabled: false, match_prefix: true }])
  })

  it("leaves unrelated rows exact", async () => {
    const r = await db.query(`SELECT match_prefix FROM redirects WHERE source_path='/old'`)
    expect(r.rows).toEqual([{ match_prefix: false }])
  })

  it("is idempotent", async () => {
    expect(await dump()).toEqual(afterFirst)
    expect((await db.query(`SELECT count(*)::int AS n FROM redirects`)).rows).toEqual([{ n: 10 }])
  })

  it("a re-run does not bump updated_at", async () => {
    expect((await db.query(`SELECT source_path, updated_at FROM redirects ORDER BY source_path`)).rows).toEqual(stamps)
  })

  it("the script runs the same statements as the .sql file", () => {
    const norm = (s: string) => s.replace(/\s+/g, " ").trim()
    const statements = sqlText
      .split("\n")
      .filter((l) => !l.startsWith("--"))
      .join("\n")
      .split(";")
      .map(norm)
      .filter(Boolean)
    expect(statements).toHaveLength(2)
    for (const s of statements) expect(norm(jsText)).toContain(s)
  })
})
