import { neon } from "@neondatabase/serverless"
import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { SignJWT, jwtVerify } from "jose"

const sql = neon(process.env.DATABASE_URL!)
const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || "your-secret-key-change-in-production")

export interface AdminUser {
  id: string
  username: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

export async function getAdminUser(username: string): Promise<{ id: string; username: string; password_hash: string } | null> {
  const users = await sql`
    SELECT id, username, password_hash
    FROM admin_users
    WHERE username = ${username}
  `
  return users.length > 0 ? (users[0] as { id: string; username: string; password_hash: string }) : null
}

export async function authenticateUser(username: string, password: string): Promise<AdminUser | null> {
  console.log("[v0] Attempting authentication for username:", username)

  const users = await sql`
    SELECT id, username, password_hash
    FROM admin_users
    WHERE username = ${username}
  `

  console.log("[v0] Found users:", users.length)

  if (users.length === 0) {
    console.log("[v0] No user found with username:", username)
    return null
  }

  const user = users[0]
  console.log("[v0] User found, verifying password...")

  const isValid = await verifyPassword(password, user.password_hash)

  console.log("[v0] Password verification result:", isValid)

  if (!isValid) return null

  console.log("[v0] Authentication successful for user:", user.username)
  return { id: user.id, username: user.username }
}

export async function createSession(user: AdminUser) {
  const token = await new SignJWT({ userId: user.id, username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime("7d")
    .sign(JWT_SECRET)

  const cookieStore = await cookies()
  cookieStore.set("admin_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7, // 7 days
    path: "/",
  })
}

export async function getSession(): Promise<AdminUser | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get("admin_session")?.value

  if (!token) return null

  try {
    const verified = await jwtVerify(token, JWT_SECRET)
    return verified.payload as unknown as AdminUser
  } catch {
    return null
  }
}

export async function destroySession() {
  const cookieStore = await cookies()
  cookieStore.delete("admin_session")
}

export async function updateAdminCredentials(
  currentUsername: string,
  newUsername: string,
  newPassword: string,
): Promise<boolean> {
  try {
    const passwordHash = await hashPassword(newPassword)

    await sql`
      UPDATE admin_users
      SET username = ${newUsername},
          password_hash = ${passwordHash},
          setup_locked = true,
          updated_at = CURRENT_TIMESTAMP
      WHERE username = ${currentUsername}
    `

    return true
  } catch {
    return false
  }
}

export async function verifyRecoveryAnswer(answer: string): Promise<{ valid: boolean; user: AdminUser } | null> {
  const users = await sql`
    SELECT id, username, recovery_answer_hash
    FROM admin_users
    LIMIT 1
  `
  if (users.length === 0 || !users[0].recovery_answer_hash) return null

  const normalized = answer.toLowerCase().trim()
  const valid = await verifyPassword(normalized, users[0].recovery_answer_hash as string)
  return { valid, user: { id: users[0].id, username: users[0].username } }
}

export async function getRecoveryQuestion(): Promise<string | null> {
  const users = await sql`
    SELECT recovery_question FROM admin_users LIMIT 1
  `
  return users.length > 0 ? (users[0].recovery_question as string | null) : null
}

export async function setRecoveryCredentials(
  userId: string,
  question: string,
  answerHash: string,
): Promise<void> {
  await sql`
    UPDATE admin_users
    SET recovery_question = ${question},
        recovery_answer_hash = ${answerHash}
    WHERE id = ${userId}
  `
}

export async function getAdminStatus(): Promise<{ setupLocked: boolean } | null> {
  const users = await sql`
    SELECT setup_locked FROM admin_users LIMIT 1
  `
  if (users.length === 0) return null
  return { setupLocked: users[0].setup_locked as boolean }
}
