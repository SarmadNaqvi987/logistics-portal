import { createClientComponentClient } from "@supabase/auth-helpers-nextjs"
import { createClient } from "@supabase/supabase-js"

import type { Database } from "@/lib/database.types"

// Check if environment variables are defined
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const supabaseServiceKey = process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY

// Validate environment variables
if (!supabaseUrl) {
  console.error("Missing environment variable: NEXT_PUBLIC_SUPABASE_URL")
}

if (!supabaseAnonKey) {
  console.error("Missing environment variable: NEXT_PUBLIC_SUPABASE_ANON_KEY")
}

const clientOptions = {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
  },
}

// Use the Next.js auth helper so PKCE verifier & sessions round-trip via cookies
export const supabase = createClientComponentClient<Database>({
  supabaseUrl: supabaseUrl ?? "",
  supabaseKey: supabaseAnonKey ?? "",
  options: clientOptions,
})

// Create a Supabase admin client with the service role key for server-side operations
export const supabaseAdmin = supabaseServiceKey ? createClient(supabaseUrl || "", supabaseServiceKey) : supabase // Fallback to regular client if service key is not available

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
