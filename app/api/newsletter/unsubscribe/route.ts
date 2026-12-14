import { actionHandlers } from "@/lib/newsletter-actions"
import { unsubscribeEmail } from "@/lib/newsletter"

export const { GET, POST } = actionHandlers("unsubscribe", unsubscribeEmail)
