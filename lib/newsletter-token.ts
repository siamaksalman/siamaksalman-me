import { createHmac, timingSafeEqual } from "node:crypto"

import { getSiteUrl } from "@/lib/site"

export type NewsletterAction = "confirm" | "unsubscribe"

function secret() {
  const value = process.env.NEWSLETTER_SECRET?.trim()
  if (!value || value.length < 16) {
    throw new Error("NEWSLETTER_SECRET must be set to a random string of at least 16 characters")
  }
  return value
}

// Stateless signed token: it proves the link was issued by us for this exact email + action.
export function signToken(action: NewsletterAction, email: string) {
  return createHmac("sha256", secret()).update(`${action}:${email}`).digest("base64url")
}

export function verifyToken(action: NewsletterAction, email: string, token: string) {
  const expected = Buffer.from(signToken(action, email))
  const given = Buffer.from(token)
  return expected.length === given.length && timingSafeEqual(expected, given)
}

export function actionUrl(action: NewsletterAction, email: string) {
  const query = new URLSearchParams({ e: email, t: signToken(action, email) })
  return `${getSiteUrl()}/api/newsletter/${action}?${query}`
}
