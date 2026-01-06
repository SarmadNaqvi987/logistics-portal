import { createBrowserClient } from "@supabase/ssr"
import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

// Check if environment variables are defined
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const clientOptions = {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
  },
} as const

// Use the Next.js auth helper so PKCE verifier & sessions round-trip via cookies
export const supabase = createBrowserClient<Database>(
  supabaseUrl ?? "",
  supabaseAnonKey ?? "",
  clientOptions
)

// Helper function to get user session
export async function getUserSession() {
  try {
    const { data, error } = await supabase.auth.getSession()
    if (error) {
      console.error("Error getting session:", error.message)
      return null
    }
    return data.session
  } catch (err) {
    console.error("Failed to get user session:", err)
    return null
  }
}
