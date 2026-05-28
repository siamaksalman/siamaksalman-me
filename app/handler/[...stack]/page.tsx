import { StackHandler } from "@stackframe/stack"
import { stackServerApp } from "@/lib/stack"

export default function Handler(props: any) {
  if (!stackServerApp) {
    return null
  }

  return <StackHandler fullPage app={stackServerApp} {...props} />
}
