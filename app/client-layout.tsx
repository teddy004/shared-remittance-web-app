"use client"
import type React from "react"
import { Header } from "@/components/header"
import { Footer } from "@/components/footer"
import { PageContent } from "@/components/page-content"
import { usePathname } from "next/navigation"

export default function AppContent({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const pathname = usePathname()
  const isDashboard = pathname?.startsWith("/dashboard")
  return (
    <>
      {!isDashboard && <Header />}
      <main className="flex-1">
        <PageContent>{children}</PageContent>
      </main>
      {!isDashboard && <Footer />}
    </>
  )
}
