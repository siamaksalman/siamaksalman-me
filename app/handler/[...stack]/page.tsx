import { StackHandler } from "@stackframe/stack"
import { stackServerApp } from "@/lib/stack"

export default function Handler(props: Omit<React.ComponentProps<typeof StackHandler>, "app" | "fullPage">) {
  if (!stackServerApp) {
    return null
  }

  return <StackHandler fullPage app={stackServerApp} {...props} />
}
