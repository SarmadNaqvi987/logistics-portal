"use server"

import { createServerActionClient } from "@supabase/auth-helpers-nextjs"
import { cookies } from "next/headers"

export async function createUserOnServer(email: string, password: string) {
    console.log("Creating user on server:", email   , password)
  const supabase = createServerActionClient({ cookies })

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })

  if (error) throw error
  return data
}