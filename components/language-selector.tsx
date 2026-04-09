"use client"

import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Globe } from "lucide-react"
import Link from "next/link"
import { SUPPORTED_LANGUAGES } from "@/lib/types"

interface LanguageSelectorProps {
  postSlug: string
}

export function LanguageSelector({ postSlug }: LanguageSelectorProps) {
  const pathname = usePathname()

  const activeLocale = SUPPORTED_LANGUAGES.find((l) => pathname.startsWith(`/${l.locale}/`))?.locale || "en"
  const currentLanguage = SUPPORTED_LANGUAGES.find((l) => l.locale === activeLocale) || SUPPORTED_LANGUAGES[0]

  const getHref = (locale: string) =>
    locale === "en" ? `/posts/${postSlug}` : `/${locale}/posts/${postSlug}`

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2">
          <Globe className="h-4 w-4" />
          <span className="hidden sm:inline">
            {currentLanguage.flag} {currentLanguage.name}
          </span>
          <span className="sm:hidden">{currentLanguage.flag}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {SUPPORTED_LANGUAGES.map((lang) => (
          <DropdownMenuItem key={lang.locale} asChild className={activeLocale === lang.locale ? "bg-accent" : ""}>
            <Link href={getHref(lang.locale)}>
              <span className="mr-2">{lang.flag}</span>
              {lang.name}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
