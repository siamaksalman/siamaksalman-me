import { type NextRequest, NextResponse } from "next/server"
import { neon } from "@neondatabase/serverless"
import { hashPassword } from "@/lib/auth"

const sql = neon(process.env.DATABASE_URL!)

export async function POST(request: NextRequest) {
  try {
    console.log("[v0] Running admin user setup...")

    // Delete existing admin user if exists
    await sql`DELETE FROM admin_users WHERE username = 'admin'`
    console.log("[v0] Deleted existing admin user")

    // Hash the default password
    const passwordHash = await hashPassword("admin123")
    console.log("[v0] Generated password hash")

    // Insert new admin user
    const result = await sql`
      INSERT INTO admin_users (username, password_hash) 
      VALUES ('admin', ${passwordHash})
      RETURNING id, username, created_at
    `

    console.log("[v0] Admin user created:", result[0])

    return NextResponse.json({
      success: true,
      message: "Default admin user created successfully",
      user: result[0],
    })
  } catch (error) {
    console.error("[v0] Setup error:", error)
    return NextResponse.json(
      {
        error: "Failed to create admin user",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
