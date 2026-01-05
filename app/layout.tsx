import type React from "react"
import type { Metadata } from "next"

import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

import { StackProvider, StackTheme } from "@stackframe/stack"
import { stackServerApp } from "@/lib/stack"

import { Geist_Mono as V0_Font_Geist_Mono } from 'next/font/google'

// Initialize fonts
const _geistMono = V0_Font_Geist_Mono({ subsets: ['latin'], weight: ["100","200","300","400","500","600","700","800","900"] })

export const metadata: Metadata = {
  title: {
    default: "AI Blog Platform - AI-Powered Content Generation",
    template: "%s | AI Blog Platform",
  },
  description:
    "A powerful blogging platform with AI-powered content generation. Create, manage, and publish blog posts with the help of advanced AI technology.",
  keywords: ["AI blog", "content generation", "blogging platform", "AI writing", "automated content"],
  authors: [{ name: "AI Blog Platform" }],
  creator: "AI Blog Platform",
  publisher: "AI Blog Platform",
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "AI Blog Platform - AI-Powered Content Generation",
    description: "A powerful blogging platform with AI-powered content generation",
    siteName: "AI Blog Platform",
  },
  twitter: {
    card: "summary_large_image",
    title: "AI Blog Platform - AI-Powered Content Generation",
    description: "A powerful blogging platform with AI-powered content generation",
    creator: "@aiblogplatform",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  generator: "v0.app",
  icons: {
    icon: [
      {
        url: "/icon-light-32x32.png",
        media: "(prefers-color-scheme: light)",
      },
      {
        url: "/icon-dark-32x32.png",
        media: "(prefers-color-scheme: dark)",
      },
      {
        url: "/icon.svg",
        type: "image/svg+xml",
      },
    ],
    apple: "/apple-icon.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`font-sans antialiased ${_geistMono.className}`}>
        <StackProvider app={stackServerApp}>
          <StackTheme>{children}</StackTheme>
        </StackProvider>
        <Analytics />
      </body>
    </html>
  )
}
