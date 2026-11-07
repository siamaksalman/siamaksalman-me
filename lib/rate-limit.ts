import { createHash } from "node:crypto"

import { sql } from "@/lib/db"

// Fixed-window counter in Postgres. Serverless instances share no memory, so the
// counter has to live in the database. The upsert is a single atomic statement.
export async function hitRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; retryAfter: number }> {
  const [row] = await sql`
    INSERT INTO rate_limits (key, window_start, count)
    VALUES (
      ${key},
      to_timestamp(floor(extract(epoch from now()) / ${windowSeconds}::int) * ${windowSeconds}::int),
      1
    )
    ON CONFLICT (key, window_start) DO UPDATE SET count = rate_limits.count + 1
    RETURNING
      count,
      extract(epoch from (window_start + ${windowSeconds}::int * interval '1 second' - now()))::int AS retry_after
  `

  // Opportunistic cleanup so the table cannot grow without bound.
  if (Math.random() < 0.01) {
    await sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`.catch(() => {})
  }

  if (Number(row.count) <= limit) return { allowed: true, retryAfter: 0 }
  return { allowed: false, retryAfter: Math.max(1, Number(row.retry_after) || 1) }
}

// Identify a client by a salted hash of its IP so raw addresses are never stored.
// x-real-ip / x-forwarded-for are set by the platform edge on Vercel; clients cannot spoof them there.
export function clientKey(request: Request): string {
  const ip =
    request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  const salt = process.env.RATE_LIMIT_SALT ?? ""
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex")
}
