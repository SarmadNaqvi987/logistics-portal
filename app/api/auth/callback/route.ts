import { NextRequest, NextResponse } from "next/server"
import { cookies } from "next/headers"
import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs"

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const next = searchParams.get("next") ?? "/dashboard"

  if (code) {
    const supabase = createRouteHandlerClient({ cookies })

    try {
      await supabase.auth.exchangeCodeForSession(code)
    } catch (error) {
      console.error("Supabase OAuth exchange failed:", error)
      return NextResponse.redirect(`${origin}/rider/login?error=oAuth`)
    }
  }

  return NextResponse.redirect(`${origin}${next}`)
}
