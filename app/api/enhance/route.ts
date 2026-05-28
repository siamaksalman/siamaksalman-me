import { GoogleGenerativeAI } from "@google/generative-ai"
import { NextResponse } from "next/server"
import { requireContentAccess, unauthorized } from "@/lib/content-auth"
import { SEO_AEO_SYSTEM_INSTRUCTION } from "@/lib/seo"

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || "")

export async function POST(request: Request) {
  try {
    const access = await requireContentAccess(request)
    if (!access) {
      return unauthorized()
    }

    const { content, type = "improve" } = await request.json()

    if (!content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 })
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google Gemini API key is not configured" }, { status: 500 })
    }

    let systemPrompt = ""
    let userPrompt = ""

    if (type === "improve") {
      systemPrompt =
        "You are a professional content editor. Improve the blog post content by fixing grammar and spelling, enhancing readability, improving SEO, and making it more engaging. Preserve the markdown formatting."
      userPrompt = `Improve this blog post:\n\n${content}`
    } else if (type === "expand") {
      systemPrompt =
        "You are a content writer. Expand the blog post with more details, examples, and insights while maintaining the same tone. Preserve the markdown formatting."
      userPrompt = `Expand this blog post with more content:\n\n${content}`
    } else if (type === "simplify") {
      systemPrompt =
        "You are a content simplifier. Make the blog post easier to understand while keeping all key points. Use simpler words and shorter sentences. Preserve the markdown formatting."
      userPrompt = `Simplify this blog post:\n\n${content}`
    }

    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview", systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION })
    const result = await model.generateContent(`${systemPrompt}\n\n${userPrompt}`)
    const text = result.response.text()

    return NextResponse.json({ text })
  } catch (error) {
    console.error("[v0] Error enhancing content:", error)
    const errorMessage = error instanceof Error ? error.message : "Failed to enhance content"
    return NextResponse.json({ error: errorMessage }, { status: 500 })
  }
}
