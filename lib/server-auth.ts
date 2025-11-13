import { cookies } from "next/headers"
import { createServerComponentClient } from "@supabase/auth-helpers-nextjs"

import type { Database } from "@/lib/database.types"
import type { Company, User } from "@/types"

type UserWithCompany = User & { company?: Company | null }

export async function getServerClient() {
  const cookieStore = await cookies()
  return createServerComponentClient<Database>({ cookies: () => cookieStore })
}

export async function getServerUser() {
  const supabase = await getServerClient()

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.user) {
    return { user: null as UserWithCompany | null, supabase }
  }

  const { data: userData, error } = await supabase
    .from("users")
    .select("*, company:companies!users_company_id_fkey(*)")
    .eq("id", session.user.id)
    .maybeSingle()

  if (error) {
    console.error("Error fetching server user:", error)
    return { user: null as UserWithCompany | null, supabase }
  }

  return { user: (userData as UserWithCompany) ?? null, supabase }
}
