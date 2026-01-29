'use server'

import { supabaseAdmin } from "@/lib/supabaseAdmin"
import { getServerUser } from "@/lib/server-auth"

export async function createUserOnServer(email: string, password: string) {
  // Check if the current user has permission to create users
  const authData = await getServerUser()
  const currentUser = authData?.user ?? null

  console.log("🔑 createUserOnServer - Current user:", {
    id: currentUser?.id,
    email: currentUser?.email,
    role: currentUser?.role,
  })

  // Verify environment variables
  console.log("🔧 Environment check:", {
    hasServiceRoleKey: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    serviceKeyLength: process.env.SUPABASE_SERVICE_ROLE_KEY?.length || 0,
    NODE_ENV: process.env.NODE_ENV,
  })

  if (!currentUser) {
    throw new Error("User not authenticated")
  }

  // Only admins and super_admins can create users
  if (currentUser.role !== "admin" && currentUser.role !== "super_admin") {
    console.error(`❌ Authorization failed: User role '${currentUser.role}' is not authorized to create users`)
    throw new Error(`User role '${currentUser.role}' is not authorized to create users. Only admins and super_admins can create users.`)
  }

  console.log("📧 Attempting to create user with email:", email)

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })

  if (error) {
    console.error("❌ Supabase createUser error:", {
      message: error.message,
      status: error.status,
      code: (error as any).code,
      name: error.name,
      fullError: JSON.stringify(error, null, 2),
    })
    throw error
  }

  console.log("✅ User created successfully:", { userId: data.user?.id, email: data.user?.email })
  return data
}