import { sql } from "@/lib/db"

export const MAX_CONNECTION_NAME_LENGTH = 80

export interface OAuthConnectionRecord {
  id: string
  name: string
  redirect_host: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

// One row per completed OAuth login (code exchange), so each client shows up separately in admin.
// The code's jti is unique, which makes each authorization code single-use: a replay returns null.
export async function createConnection(name: string, redirectHost: string, codeJti: string) {
  const rows = await sql`
    INSERT INTO oauth_connections (name, redirect_host, code_jti, last_used_at)
    VALUES (${name}, ${redirectHost}, ${codeJti}, NOW())
    ON CONFLICT (code_jti) DO NOTHING
    RETURNING id
  `
  return rows.length > 0 ? (rows[0].id as string) : null
}

export async function listConnections() {
  const rows = await sql`
    SELECT id, name, redirect_host, created_at, last_used_at, revoked_at
    FROM oauth_connections
    ORDER BY created_at DESC
  `
  return rows as OAuthConnectionRecord[]
}

export async function revokeConnection(id: string) {
  const rows = await sql`
    UPDATE oauth_connections
    SET revoked_at = NOW()
    WHERE id = ${id} AND revoked_at IS NULL
    RETURNING id
  `
  return rows.length > 0
}

// Checks the connection is live and records the use in one round trip.
export async function touchConnection(id: string) {
  const rows = await sql`
    UPDATE oauth_connections
    SET last_used_at = NOW()
    WHERE id = ${id} AND revoked_at IS NULL
    RETURNING id
  `
  return rows.length > 0
}
