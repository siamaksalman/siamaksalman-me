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

    const { content, title, locale } = await request.json()

    if (!content || !title) {
      return NextResponse.json({ error: "content and title are required" }, { status: 400 })
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json({ error: "Google Gemini API key is not configured" }, { status: 500 })
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-3-flash-preview",
      systemInstruction: SEO_AEO_SYSTEM_INSTRUCTION,
    })

    const prompt = `Analyze this blog post and return a JSON object with SEO/AEO optimization data.

Post title: ${title}
Target locale: ${locale || "en"}

Post content:
${content}

Return ONLY valid JSON (no markdown, no code blocks) with this exact structure:
{
  "seoTitle": "optimized title under 60 chars with primary keyword first",
  "seoDescription": "compelling meta description under 160 chars with CTA",
  "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
  "faqSuggestions": [
    { "question": "Question matching user search intent?", "answer": "Direct, concise answer." },
    { "question": "Another common question about this topic?", "answer": "Direct, concise answer." },
    { "question": "A follow-up question users might ask?", "answer": "Direct, concise answer." }
  ],
  "geoRegions": ["locale1", "locale2"]
}

Requirements:
- seoTitle: primary keyword first, under 60 characters, compelling
- seoDescription: under 160 characters, includes a call-to-action
- keywords: 5-10 specific keywords (include long-tail variants, avoid single generic words)
- faqSuggestions: 3-5 Q&A pairs targeting featured snippets, questions phrased as users search
- geoRegions: IETF locale codes most relevant for this content (e.g. ["en-US", "en-GB"] or ["es-ES", "es-MX"])`

    const result = await model.generateContent(prompt)
    const rawText = result.response.text().trim()

    // Strip any accidental markdown code fences
    const jsonText = rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()

    let parsed: {
      seoTitle: string
      seoDescription: string
      keywords: string[]
      faqSuggestions: Array<{ question: string; answer: string }>
      geoRegions: string[]
    }

    try {
      parsed = JSON.parse(jsonText)
    } catch {
      console.error("[v0] SEO analyze: failed to parse Gemini JSON:", jsonText)
      return NextResponse.json({ error: "Failed to parse SEO analysis response" }, { status: 500 })
    }

    return NextResponse.json({
      seoTitle: parsed.seoTitle || "",
      seoDescription: parsed.seoDescription || "",
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      faqSuggestions: Array.isArray(parsed.faqSuggestions) ? parsed.faqSuggestions : [],
      geoRegions: Array.isArray(parsed.geoRegions) ? parsed.geoRegions : [],
    })
  } catch (error) {
    console.error("[v0] SEO analyze error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "SEO analysis failed" },
      { status: 500 },
    )
  }
}
