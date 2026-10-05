import { createHash, randomBytes } from "node:crypto"

import { sql } from "@/lib/db"

export const API_KEY_PREFIX = "blog_"
const DISPLAY_PREFIX_LENGTH = 8

export interface ApiKeyRecord {
  id: string
  name: string
  key_prefix: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

export function generateApiKey() {
  return `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`
}

export function hashApiKey(key: string) {
  return createHash("sha256").update(key).digest("hex")
}

export async function createApiKey(name: string) {
  const key = generateApiKey()

  const [record] = await sql`
    INSERT INTO api_keys (name, key_prefix, key_hash)
    VALUES (${name}, ${key.slice(0, DISPLAY_PREFIX_LENGTH)}, ${hashApiKey(key)})
    RETURNING id, name, key_prefix, created_at, last_used_at, revoked_at
  `

  return { record: record as ApiKeyRecord, key }
}

export async function listApiKeys() {
  const rows = await sql`
    SELECT id, name, key_prefix, created_at, last_used_at, revoked_at
    FROM api_keys
    ORDER BY created_at DESC
  `
  return rows as ApiKeyRecord[]
}

export async function revokeApiKey(id: string) {
  const rows = await sql`
    UPDATE api_keys
    SET revoked_at = NOW()
    WHERE id = ${id} AND revoked_at IS NULL
    RETURNING id
  `
  return rows.length > 0
}

// Lookup is by hash equality; the hash is preimage-resistant, so comparing
// it in the DB leaks nothing useful about the key.
export async function verifyApiKey(key: string) {
  if (!key.startsWith(API_KEY_PREFIX)) return false

  const rows = await sql`
    SELECT id FROM api_keys
    WHERE key_hash = ${hashApiKey(key)} AND revoked_at IS NULL
    LIMIT 1
  `
  if (rows.length === 0) return false

  try {
    await sql`UPDATE api_keys SET last_used_at = NOW() WHERE id = ${rows[0].id}`
  } catch (error) {
    console.error("[v0] Failed to update API key last_used_at:", error)
  }

  return true
}
