import type React from "react"
import type { Metadata } from "next"

import { GoogleAnalytics } from "@next/third-parties/google"
import "./globals.css"

import { StackProvider, StackTheme } from "@stackframe/stack"
import { headers } from "next/headers"
import { stackServerApp } from "@/lib/stack"
import { htmlLangAttributes, LOCALE_HEADER } from "@/lib/locale"
import { isStaticExportEnabled } from "@/lib/static-export"
import { HtmlLangSync } from "@/components/html-lang-sync"
import { AUTHOR_NAME, FEED_ALTERNATE_TYPES, getSiteUrl, SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, TWITTER_HANDLE } from "@/lib/site"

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

// GA4 measurement ID (e.g. "G-XXXXXXXXXX"). Nothing is loaded when unset.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID

export const metadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  authors: [{ name: AUTHOR_NAME, url: "/" }],
  creator: AUTHOR_NAME,
  publisher: AUTHOR_NAME,
  metadataBase: new URL(getSiteUrl()),
  alternates: {
    types: FEED_ALTERNATE_TYPES,
  },
  // og:image / twitter:image come from the file-based opengraph-image.tsx / twitter-image.tsx routes.
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    siteName: SITE_NAME,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site: TWITTER_HANDLE,
    creator: TWITTER_HANDLE,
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

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  // Static export renders one build per locale: STATIC_LOCALE pinpoints the rendered
  // locale so <html lang/dir> is baked into the exported file. The LOCALE_HEADER path
  // only exists on a live server (the proxy is not part of a static host).
  let locale: string | null = null
  if (isStaticExportEnabled()) {
    locale = process.env.STATIC_LOCALE ?? null
    if (!locale) throw new Error("STATIC_EXPORT=1 requires STATIC_LOCALE to be set")
  } else {
    locale = (await headers()).get(LOCALE_HEADER)
  }
  const { lang, dir } = htmlLangAttributes(locale)
  // In static export there is no /handler route to serve Stack's client requests,
  // so the provider is skipped; exported pages are public content only.
  const stackApp = stackServerApp && !isStaticExportEnabled() ? stackServerApp : null
  if (!stackApp) {
    return (
      <html lang={lang} dir={dir} className={`${_dmSerif.variable} ${_sourceSerif.variable} ${_geistMono.variable}`}>
        {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
        <body className="font-sans antialiased">
          {children}
          <HtmlLangSync />
        </body>
      </html>
    )
  }

  return (
    <html lang={lang} dir={dir} className={`${_dmSerif.variable} ${_sourceSerif.variable} ${_geistMono.variable}`}>
      {GA_ID && <GoogleAnalytics gaId={GA_ID} />}
      <body className="font-sans antialiased">
        <HtmlLangSync />
        <StackProvider app={stackApp}>
          <StackTheme>{children}</StackTheme>
        </StackProvider>
      </body>
    </html>
  )
}
