import { generateText } from "ai"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  try {
    const { content, type = "improve" } = await request.json()

    console.log("[v0] Enhance request received:", { type, contentLength: content?.length })

    if (!content) {
      return NextResponse.json({ error: "Content is required" }, { status: 400 })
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

    console.log("[v0] Calling AI Gateway with openai/gpt-4o-mini...")

    const { text } = await generateText({
      model: "openai/gpt-4o-mini",
      system: systemPrompt,
      prompt: userPrompt,
    })

    console.log("[v0] Enhancement successful, text length:", text?.length)

    return NextResponse.json({ text })
  } catch (error) {
    console.error("[v0] Error enhancing content:", error)
    const errorMessage = error instanceof Error ? error.message : "Failed to enhance content"
    console.error("[v0] Full error details:", JSON.stringify(error, null, 2))
    return NextResponse.json({ error: errorMessage, details: String(error) }, { status: 500 })
  }
}
