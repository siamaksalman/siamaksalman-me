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

export async function authenticateUser(username: string, password: string): Promise<AdminUser | null> {
  const users = await sql`
    SELECT id, username, password_hash 
    FROM admin_users 
    WHERE username = ${username}
  `

  if (users.length === 0) return null

  const user = users[0]
  const isValid = await verifyPassword(password, user.password_hash)

  if (!isValid) return null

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
          updated_at = CURRENT_TIMESTAMP
      WHERE username = ${currentUsername}
    `

    return true
  } catch {
    return false
  }
}
