import type React from "react"
import type { Metadata } from "next"

import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

import { StackProvider, StackTheme } from "@stackframe/stack"
import { stackServerApp } from "@/lib/stack"
import { getSiteUrl } from "@/lib/site"

import { Geist_Mono as V0_Font_Geist_Mono, DM_Serif_Display, Source_Serif_4 } from 'next/font/google'

const _geistMono = V0_Font_Geist_Mono({ subsets: ['latin'], weight: ["400","500","700"], variable: '--font-mono-var', display: 'swap' })
const _dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-display',
  display: 'swap',
})
const _sourceSerif = Source_Serif_4({
  subsets: ['latin'],
  weight: ['400', '600'],
  style: ['normal', 'italic'],
  variable: '--font-body',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: "Siamak Salman — Fractional CTO & Writer",
    template: "%s | Siamak Salman",
  },
  description:
    "Fractional CTO providing strategic technology leadership for growing businesses. Writing on technology, architecture, and leadership.",
  keywords: [
    "Fractional CTO",
    "Technical Leadership",
    "Siamak Salman",
    "Technology Strategy",
    "Engineering Leadership",
    "Software Architecture",
  ],
  authors: [{ name: "Siamak Salman" }],
  creator: "Siamak Salman",
  publisher: "Siamak Salman",
  metadataBase: new URL(getSiteUrl()),
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: "Siamak Salman — Fractional CTO & Writer",
    description:
      "Strategic technology leadership for growing businesses. Writing on technology, leadership, and building things that matter.",
    siteName: "Siamak Salman",
    images: [
      {
        url: "/placeholder-user.jpg",
        width: 800,
        height: 600,
        alt: "Siamak Salman — Fractional CTO & Writer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Siamak Salman — Fractional CTO & Writer",
    description:
      "Strategic technology leadership for growing businesses.",
    creator: "@siamaksalman",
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
  if (!stackServerApp) {
    return (
      <html lang="en" className={`${_dmSerif.variable} ${_sourceSerif.variable} ${_geistMono.variable}`}>
        <body className="font-sans antialiased">
          {children}
          <Analytics />
        </body>
      </html>
    )
  }

  return (
    <html lang="en" className={`${_dmSerif.variable} ${_sourceSerif.variable} ${_geistMono.variable}`}>
      <body className="font-sans antialiased">
        <StackProvider app={stackServerApp}>
          <StackTheme>{children}</StackTheme>
        </StackProvider>
        <Analytics />
      </body>
    </html>
  )
}
