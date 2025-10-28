// app/actions/auth.ts
'use server'

import { cookies } from 'next/headers'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'
import type { User } from '@/types'

export async function serverSignIn(email: string, password: string) {
  try {
    const supabase = createServerActionClient({ cookies })

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      return {
        error: {
          message: error.message,
          code: error.code,
          status: error.status,
        },
        data: null,
      }
    }

    let appUser: User | null = null
    let redirectTo = "/dashboard"

    if (data.user?.id) {
      const { data: userRecord, error: userFetchError } = await supabase
        .from("users")
        .select("*")
        .eq("id", data.user.id)
        .maybeSingle()

      if (!userFetchError && userRecord) {
        appUser = userRecord as User

        if (appUser.role === "rider") {
          redirectTo = "/rider"
        } else if (appUser.role === "printer") {
          redirectTo = "/printer"
        }
      }
    }

    return { data: { auth: data, user: appUser, redirectTo }, error: null }
  } catch (err: any) {
    return {
      error: {
        message: err.message || "Unexpected server error",
        code: err.code || "unknown_error",
        status: err.status || 500,
      },
      data: null,
    }
  }
}
export async function serverSignOut() {
  const supabase = createServerActionClient({ cookies })
  await supabase.auth.signOut()
}
