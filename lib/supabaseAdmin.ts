import { createClient } from "@supabase/supabase-js"
import { supabase as browserClient } from "./supabase"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

// Log configuration status (server-side only)
if (typeof window === "undefined") {
  console.log("🔐 Supabase Admin Configuration:", {
    hasUrl: !!supabaseUrl,
    hasServiceKey: !!supabaseServiceKey,
    serviceKeyLength: supabaseServiceKey ? supabaseServiceKey.length : 0,
    usingAdminClient: !!(supabaseUrl && supabaseServiceKey),
    environment: process.env.NODE_ENV,
  })
}

if (!supabaseServiceKey) {
  if (typeof window === "undefined") {
    console.error("❌ CRITICAL: SUPABASE_SERVICE_ROLE_KEY is missing! supabaseAdmin will fallback to the regular client, which may have RLS restrictions and will cause auth errors.")
  }
} else if (process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY === supabaseServiceKey && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
  if (typeof window === "undefined") {
    console.warn("⚠️ SECURITY WARNING: Using NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY on the server. Service role keys should NOT be public. Please rename this to SUPABASE_SERVICE_ROLE_KEY in your .env and remove the NEXT_PUBLIC_ prefix.")
  }
}

export const supabaseAdmin = (supabaseUrl && supabaseServiceKey)
  ? createClient(supabaseUrl, supabaseServiceKey)
  : browserClient
