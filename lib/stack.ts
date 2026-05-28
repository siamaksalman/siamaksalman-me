import "server-only"
import { StackServerApp } from "@stackframe/stack"

const stackProjectId = process.env.NEXT_PUBLIC_STACK_PROJECT_ID?.trim()
const stackPublishableClientKey = process.env.NEXT_PUBLIC_STACK_PUBLISHABLE_CLIENT_KEY?.trim()
const stackSecretServerKey = process.env.STACK_SECRET_SERVER_KEY?.trim()

export const stackServerApp =
  stackProjectId && stackPublishableClientKey && stackSecretServerKey
    ? new StackServerApp({
        tokenStore: "nextjs-cookie",
      })
    : null
