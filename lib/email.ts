import nodemailer from "nodemailer"

export type EmailMessage = {
  to: string
  subject: string
  html: string
  text: string
  headers?: Record<string, string>
}

function config() {
  const host = process.env.SMTP_HOST?.trim()
  const from = process.env.NEWSLETTER_FROM?.trim()
  if (!host || !from) {
    throw new Error("SMTP_HOST and NEWSLETTER_FROM must be set to send email")
  }
  const port = Number(process.env.SMTP_PORT) || 587
  const user = process.env.SMTP_USER?.trim()
  const pass = process.env.SMTP_PASS
  // Port 465 is implicit TLS; 587/25 start plain and upgrade with STARTTLS. SMTP_SECURE overrides.
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465
  return { host, port, secure, from, auth: user ? { user, pass: pass ?? "" } : undefined }
}

// Sends one message per recipient (so recipients never see each other) over a pooled connection.
// A failure for one recipient is counted and does not stop the rest.
export async function sendEmails(messages: EmailMessage[]) {
  const { from, host, port, secure, auth } = config()
  const transport = nodemailer.createTransport({ host, port, secure, auth, pool: true, maxConnections: 3 })
  let sent = 0
  let failed = 0

  try {
    for (const message of messages) {
      try {
        await transport.sendMail({ from, ...message })
        sent += 1
      } catch (error) {
        console.error("[email] send failed:", error)
        failed += 1
      }
    }
  } finally {
    transport.close()
  }

  return { sent, failed }
}
