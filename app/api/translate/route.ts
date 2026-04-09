import { GoogleGenerativeAI } from "@google/generative-ai"
import { NextResponse } from "next/server"
import { SEO_AEO_SYSTEM_INSTRUCTION } from "@/lib/seo"

const genAI = new GoogleGenerativeAI(process.env.GOOGLE_GENERATIVE_AI_API_KEY || "")

export async function POST(request: Request) {
  try {
    const { text, targetLanguage, type = "content" } = await request.json()

    if (!text || !targetLanguage) {
      return NextResponse.json({ error: "Text and target language are required" }, { status: 400 })
    }

    console.log("[v0] Translating:", { targetLanguage, type, textLength: text.length })

    const model = genAI.getGenerativeModel({ model: "gemini-3-flash-preview", systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION })

    let prompt = ""
    if (type === "title") {
      prompt = `Translate the following blog post title to ${targetLanguage}. Only return the translated title, nothing else:\n\n${text}`
    } else if (type === "excerpt") {
      prompt = `Translate the following blog post excerpt to ${targetLanguage}. Maintain the same tone and style. Only return the translated excerpt:\n\n${text}`
    } else if (type === "seo_title") {
      prompt = `Translate the following SEO title to ${targetLanguage}. Keep it optimized for search engines (under 60 characters). Only return the translated SEO title:\n\n${text}`
    } else if (type === "seo_description") {
      prompt = `Translate the following SEO description to ${targetLanguage}. Keep it under 160 characters and optimized for search engines. Only return the translated SEO description:\n\n${text}`
    } else {
      prompt = `Translate the following blog post content to ${targetLanguage}. Maintain the markdown formatting, tone, and style. Only return the translated content:\n\n${text}`
    }

    const result = await model.generateContent(prompt)
    const translatedText = result.response.text()

    console.log("[v0] Translation successful")

    return NextResponse.json({ text: translatedText })
  } catch (error) {
    console.error("[v0] Translation error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to translate content" },
      { status: 500 },
    )
  }
}
