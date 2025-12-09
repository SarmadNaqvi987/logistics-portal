import { cookies } from "next/headers"
import { createServerClient } from "@supabase/ssr"

import type { Database } from "@/lib/database.types"
import type { Company, User } from "@/types"

type UserWithCompany = User & { company?: Company | null }

const USER_CACHE_COOKIE = "user_cache"
const CACHE_DURATION = 5 * 60 * 1000 // 5 minutes in milliseconds

export async function getServerClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )
}

export async function getServerUser() {
  const cookieStore = await cookies()
  const supabase = await getServerClient()

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !authUser) {
    return { user: null as UserWithCompany | null, supabase }
  }

  // Try to get cached user data
  const cachedUserCookie = cookieStore.get(USER_CACHE_COOKIE)
  if (cachedUserCookie?.value) {
    try {
      const cached = JSON.parse(cachedUserCookie.value)
      // Check if cache is still valid and for the same user
      if (
        cached.userId === authUser.id &&
        cached.timestamp &&
        Date.now() - cached.timestamp < CACHE_DURATION
      ) {
        return { user: cached.user as UserWithCompany, supabase }
      }
    } catch (err) {
      console.error("Error parsing cached user:", err)
    }
  }

  // Cache miss or expired - fetch from database
  const { data: userData, error } = await supabase
    .from("users")
    .select("*, company:companies!users_company_id_fkey(*)")
    .eq("id", authUser.id)
    .maybeSingle()

  if (error) {
    console.error("Error fetching server user:", error)
    return { user: null as UserWithCompany | null, supabase }
  }

  const user = (userData as UserWithCompany) ?? null

  // Cache the user data in cookies
  if (user) {
    try {
      const cacheData = {
        userId: authUser.id,
        user,
        timestamp: Date.now(),
      }
      cookieStore.set(USER_CACHE_COOKIE, JSON.stringify(cacheData), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: Math.floor(CACHE_DURATION / 1000), // Convert to seconds
      })
    } catch (err: any) {
      // Ignore cookie modification errors in Server Components
      if (err.message && err.message.includes("Cookies can only be modified")) {
        return
      }
      console.error("Error caching user data:", err)
    }
  }

  return { user, supabase }
}

// Helper function to invalidate user cache (call after user updates)
export async function invalidateUserCache() {
  const cookieStore = await cookies()
  cookieStore.delete(USER_CACHE_COOKIE)
}
