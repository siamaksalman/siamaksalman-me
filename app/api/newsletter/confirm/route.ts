import { actionHandlers } from "@/lib/newsletter-actions"
import { confirmEmail } from "@/lib/newsletter"

export const { GET, POST } = actionHandlers("confirm", confirmEmail)
