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

    const { prompt, type = "content" } = await request.json()

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 })
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google Gemini API key is not configured" }, { status: 500 })
    }

    const systemPrompt =
      type === "title"
        ? "You are a creative blog title generator. Generate a compelling, SEO-friendly blog post title based on the topic provided. Only return the title, nothing else."
        : type === "excerpt"
          ? "You are a blog excerpt writer. Create a compelling 2-3 sentence excerpt that summarizes the main points and hooks the reader. Only return the excerpt, nothing else."
          : "You are a professional blog writer. Write engaging, informative blog content in markdown format. Use proper headings, paragraphs, and formatting."

    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
      systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION,
    })

    const result = await model.generateContent(`${systemPrompt}\n\n${prompt}`)
    const text = result.response.text()

    return NextResponse.json({ text })
  } catch (error) {
    console.error("[v0] Error generating content:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate content" },
      { status: 500 },
    )
  }
}
