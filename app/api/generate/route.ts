import { GoogleGenerativeAI } from "@google/generative-ai"
import { NextResponse } from "next/server"
import { SEO_AEO_SYSTEM_INSTRUCTION } from "@/lib/seo"

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || "")

export async function POST(request: Request) {
  try {
    const { prompt, type = "content" } = await request.json()

    console.log("[v0] Generate request received:", { type, promptLength: prompt?.length })

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 })
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google Gemini API key is not configured" }, { status: 500 })
    }

    let systemPrompt = ""

    if (type === "title") {
      systemPrompt =
        "You are a creative blog title generator. Generate a compelling, SEO-friendly blog post title based on the topic provided. Only return the title, nothing else."
    } else if (type === "excerpt") {
      systemPrompt =
        "You are a blog excerpt writer. Create a compelling 2-3 sentence excerpt that summarizes the main points and hooks the reader. Only return the excerpt, nothing else."
    } else {
      systemPrompt =
        "You are a professional blog writer. Write engaging, informative blog content in markdown format. Use proper headings, paragraphs, and formatting."
    }

    console.log("[v0] Calling Google Gemini API with gemini-pro model...")

    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview", systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION })
    const result = await model.generateContent(`${systemPrompt}\n\n${prompt}`)
    const text = result.response.text()

    console.log("[v0] AI generation successful, text length:", text?.length)

    return NextResponse.json({ text })
  } catch (error) {
    console.error("[v0] Error generating content:", error)
    const errorMessage = error instanceof Error ? error.message : "Failed to generate content"
    console.error("[v0] Full error details:", JSON.stringify(error, null, 2))
    return NextResponse.json({ error: errorMessage, details: String(error) }, { status: 500 })
  }
}
