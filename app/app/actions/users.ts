'use server'

import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { getServerUser } from "@/lib/server-auth"

export async function createUserOnServer(email: string, password: string) {
  // Check if the current user has permission to create users
  const authData = await getServerUser()
  const currentUser = authData?.user ?? null

  console.log("createUserOnServer - Current user:", {
    id: currentUser?.id,
    email: currentUser?.email,
    role: currentUser?.role,
  })

  if (!currentUser) {
    throw new Error("User not authenticated")
  }

  // Only admins and super_admins can create users
  if (currentUser.role !== "admin" && currentUser.role !== "super_admin") {
    console.error(`Authorization failed: User role '${currentUser.role}' is not authorized to create users`)
    throw new Error(`User role '${currentUser.role}' is not authorized to create users. Only admins and super_admins can create users.`)
  }

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })

  if (error) throw error
  return data
}