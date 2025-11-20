import type React from "react"
import { stackServerApp } from "@/lib/stack"
import { redirect } from "next/navigation"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const user = await stackServerApp.getUser()

  if (!user) {
    redirect("/handler/sign-in?after=/admin")
  }

  return <>{children}</>
}
