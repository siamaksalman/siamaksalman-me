import { GoogleGenerativeAI } from "@google/generative-ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { content, type = "improve" } = await request.json()

    console.log("[v0] Enhance request received:", { type, contentLength: content?.length })

    if (!content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 })
    }

    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
    if (!apiKey) {
      console.error("[v0] Missing GOOGLE_GENERATIVE_AI_API_KEY")
      return NextResponse.json({ error: "Gemini API key not configured" }, { status: 500 })
    }

    const genAI = new GoogleGenerativeAI(apiKey)
    const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash-exp" })

    let prompt = ""

    if (type === "improve") {
      prompt = `Improve the following blog post content. Make it more engaging, fix grammar and spelling, improve readability, and enhance SEO. Keep the markdown formatting:\n\n${content}`
    } else if (type === "expand") {
      prompt = `Expand the following blog post content with more details, examples, and insights. Maintain the same tone and markdown formatting:\n\n${content}`
    } else if (type === "simplify") {
      prompt = `Simplify the following blog post content to make it easier to understand while keeping all key points. Maintain markdown formatting:\n\n${content}`
    }

    console.log("[v0] Calling Gemini API...")

    const result = await model.generateContent(prompt)
    const enhancedText = result.response.text()

    console.log("[v0] Enhancement successful, text length:", enhancedText?.length)

    return NextResponse.json({ text: enhancedText })
  } catch (error) {
    console.error("[v0] Error enhancing content:", error)
    const errorMessage = error instanceof Error ? error.message : "Failed to enhance content"
    return NextResponse.json({ error: errorMessage, details: String(error) }, { status: 500 })
  }
}
