// app/actions/auth.ts
'use server'

import { cookies } from 'next/headers'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'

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
        data: null
      }
    }

    return { data, error: null }
  } catch (err: any) {
    return {
      error: {
        message: err.message || "Unexpected server error",
        code: err.code || "unknown_error",
        status: err.status || 500,
      },
      data: null
    }
  }
}
export async function serverSignOut() {
  const supabase = createServerActionClient({ cookies })
  await supabase.auth.signOut()
}