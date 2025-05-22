// app/actions/auth.ts
'use server'

import { cookies } from 'next/headers'
import { createServerActionClient } from '@supabase/auth-helpers-nextjs'

export async function serverSignIn(email: string, password: string) {
  const supabase = createServerActionClient({ cookies })
console.log('email', email)
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })   
    console.log('data', data,error)

  return { data, error }
}

export async function serverSignOut() {
  const supabase = createServerActionClient({ cookies })
  await supabase.auth.signOut()
}