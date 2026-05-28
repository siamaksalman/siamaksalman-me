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

    const { text, targetLanguage, type = "content" } = await request.json()

    if (!text || !targetLanguage) {
      return NextResponse.json({ error: "Text and target language are required" }, { status: 400 })
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google Gemini API key is not configured" }, { status: 500 })
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
      systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION,
    })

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

    return NextResponse.json({ text: translatedText })
  } catch (error) {
    console.error("[v0] Translation error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to translate content" },
      { status: 500 },
    )
  }
}
