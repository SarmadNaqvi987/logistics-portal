
import { NextResponse } from "next/server"
import { cookies } from "next/headers"

import { createClient } from "@/lib/server"

const getSiteOrigin = (request: Request) => {
  const forwardedHost = request.headers.get("x-forwarded-host")
  const envUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.NEXT_PUBLIC_SITE_URL
  const fallbackOrigin = forwardedHost ? `https://${forwardedHost}` : undefined
  return envUrl ?? fallbackOrigin ?? new URL(request.url).origin
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const code = url.searchParams.get("code")
  let next = url.searchParams.get("next") ?? "/"
  if (!next.startsWith("/")) {
    next = "/"
  }

  if (code) {
    const cookieStore = await cookies()
    const supabase = createClient(cookieStore)
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const origin = getSiteOrigin(request)
      return NextResponse.redirect(`${origin}${next}`)
    }
    console.error("exchangeCodeForSession error", error, data)
  }

  return NextResponse.redirect(`${getSiteOrigin(request)}/auth/auth-code-error`)
}
