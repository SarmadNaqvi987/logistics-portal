import { createClient } from "@supabase/supabase-js"
import { supabase as browserClient } from "./supabase"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseServiceKey) {
  if (typeof window === "undefined") {
    console.warn("SUPABASE_SERVICE_ROLE_KEY is missing. supabaseAdmin will fallback to the regular client, which may have RLS restrictions.")
  }
}

export const supabaseAdmin = (supabaseUrl && supabaseServiceKey)
  ? createClient(supabaseUrl, supabaseServiceKey)
  : browserClient // Always return a client to prevent TypeErrors
