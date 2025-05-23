import type { Metadata } from "next"
import { Inter } from "next/font/google"
import "./globals.css"
import ThemeRegistry from "@/components/theme-registry"
import { AuthProvider } from "@/components/auth-provider"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"
import { cookies } from "next/headers"

const inter = Inter({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "AJN Logistics",
  description: "A logistics management portal",
  generator: "v0.dev",
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const supabase = createServerComponentClient({ cookies })
  const {
    data: { session },
  } = await supabase.auth.getSession()

  let userFromServer = null
  // console.log("session", session)
  if (session?.user) {
    const { data: userData,error } = await supabase
      .from("users")
      .select("*")
      .eq("id", session.user.id).maybeSingle()
      // console.log("userData", userData,error)
    userFromServer = userData
    // console.log("userFromServer", userFromServer)
  }

  return (
    <html lang="en">
      <body className={inter.className}>
        <ThemeRegistry>
          <AuthProvider userFromServer={userFromServer}>
            {children}
          </AuthProvider>
          <Analytics />
          <SpeedInsights />
        </ThemeRegistry>
      </body>
    </html>
  )
}