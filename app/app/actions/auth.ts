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
 console.log(error)
    return { data, error }
  }
  catch (error) {
    console.log('error', error)
    return { error }
  }
}
export async function serverSignOut() {
  const supabase = createServerActionClient({ cookies })
  await supabase.auth.signOut()
}